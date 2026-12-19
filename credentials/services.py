"""Ed25519 cryptographic credential generation, signing, verification, and revocation.

Signing private keys are NEVER exposed to APIs or frontend clients.
- Production: set CREDENTIAL_SIGNING_PRIVATE_KEY (base64-encoded PEM) via environment variable.
- Local MVP: if unset, generates and stores a persistent dev key under `.keys/` (gitignored,
  outside static/media roots).
"""
import base64
import json
import uuid
from functools import lru_cache
from pathlib import Path

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from accounts.services import log_audit_event
from skills.models import Skill, SkillResult

from .models import Credential


def _dev_private_key_path() -> Path:
    keys_dir = Path(settings.CREDENTIAL_DEV_KEYS_DIR)
    keys_dir.mkdir(parents=True, exist_ok=True)
    return keys_dir / "dev_ed25519_private.pem"


@lru_cache(maxsize=1)
def _load_private_key() -> Ed25519PrivateKey:
    """Load the Ed25519 private signing key from env or local `.keys/` directory."""
    env_b64 = settings.CREDENTIAL_SIGNING_PRIVATE_KEY
    if env_b64:
        pem_bytes = base64.b64decode(env_b64.encode("ascii"))
        key = serialization.load_pem_private_key(pem_bytes, password=None)
        if not isinstance(key, Ed25519PrivateKey):
            raise ValueError("CREDENTIAL_SIGNING_PRIVATE_KEY must be an Ed25519 private key.")
        return key

    key_path = _dev_private_key_path()
    if key_path.exists():
        pem_bytes = key_path.read_bytes()
        key = serialization.load_pem_private_key(pem_bytes, password=None)
        if isinstance(key, Ed25519PrivateKey):
            return key

    private_key = Ed25519PrivateKey.generate()
    pem_bytes = private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    )
    key_path.write_bytes(pem_bytes)
    return private_key


def get_public_key_pem() -> str:
    """Export only the public key PEM so external verifiers can validate signatures."""
    public_key = _load_private_key().public_key()
    return public_key.public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    ).decode("ascii")


def canonicalize_payload(payload: dict) -> str:
    """Serialize payload deterministically for reproducible cryptographic verification."""
    return json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def sign_canonical_payload(canonical_text: str) -> str:
    """Sign canonical UTF-8 payload bytes using Ed25519 and return base64 signature."""
    signature_bytes = _load_private_key().sign(canonical_text.encode("utf-8"))
    return base64.b64encode(signature_bytes).decode("ascii")


def verify_signature(canonical_text: str, signature_b64: str) -> bool:
    """Verify an Ed25519 signature against the canonical payload text."""
    try:
        sig_bytes = base64.b64decode(signature_b64.encode("ascii"))
        _load_private_key().public_key().verify(sig_bytes, canonical_text.encode("utf-8"))
        return True
    except (InvalidSignature, ValueError, TypeError):
        return False


def build_credential_payload(
    *,
    credential_id: str,
    learner,
    skill: Skill,
    skill_result: SkillResult,
    issued_at_iso: str,
    is_demo: bool = False,
) -> dict:
    """Build the standardized verifiable credential claims dictionary."""
    display_name = getattr(getattr(learner, "learner_profile", None), "display_name", learner.email)
    return {
        "credential_id": credential_id,
        "issuer": "SkillProof AI",
        "key_id": settings.CREDENTIAL_SIGNING_KEY_ID,
        "algorithm": "Ed25519",
        "subject_id": str(learner.id),
        "subject_name": display_name,
        "skill_name": skill.skill_name,
        "skill_category": skill.category,
        "score": float(skill_result.score),
        "skill_level": skill_result.level,
        "evidence_reference": skill_result.evidence_reference,
        "evaluation_version": skill_result.evaluation_version,
        "evaluation_mode": skill_result.evaluation_mode,
        "issued_at": issued_at_iso,
        "verify_url": f"{settings.FRONTEND_BASE_URL}/verify/{credential_id}",
        "api_verify_url": f"{settings.APP_BASE_URL}/api/verify/{credential_id}/",
        "is_demo": bool(is_demo),
        "disclaimer": (
            "SkillProof AI MVP credential based on internal rubric thresholds; "
            "not an accredited or industry-certified standard."
        ),
    }


@transaction.atomic
def issue_credential(
    *,
    learner,
    skill: Skill,
    skill_result: SkillResult | None = None,
    is_demo: bool = False,
    request=None,
) -> Credential:
    """Generate, cryptographically sign, and persist a verifiable Credential."""
    if skill_result is None:
        skill_result = (
            SkillResult.objects.filter(learner=learner, skill=skill)
            .order_by("-score", "-assessment_date", "-id")
            .first()
        )
    if skill_result is None:
        raise ValueError(f"No demonstrated assessment evidence found for skill '{skill.skill_name}'.")

    issued_at = timezone.now()
    credential_id = f"SP-{uuid.uuid4().hex[:12].upper()}"
    payload = build_credential_payload(
        credential_id=credential_id,
        learner=learner,
        skill=skill,
        skill_result=skill_result,
        issued_at_iso=issued_at.isoformat(),
        is_demo=is_demo or getattr(learner, "is_demo", False),
    )
    canonical = canonicalize_payload(payload)
    signature = sign_canonical_payload(canonical)

    credential = Credential.objects.create(
        learner=learner,
        skill=skill,
        skill_result=skill_result,
        credential_id=credential_id,
        signed_payload=payload,
        canonical_payload=canonical,
        signature=signature,
        signing_key_id=settings.CREDENTIAL_SIGNING_KEY_ID,
        algorithm="Ed25519",
        issued_at=issued_at,
        is_demo=bool(payload["is_demo"]),
    )

    log_audit_event(
        user=learner,
        action="credential.issued",
        relevant_object=f"Credential:{credential.credential_id}",
        metadata={
            "skill": skill.skill_name,
            "score": float(skill_result.score),
            "level": skill_result.level,
        },
        request=request,
    )
    return credential


def verify_credential(credential_id: str) -> dict:
    """Verify authenticity, integrity (tamper detection), and revocation status of a credential."""
    credential = (
        Credential.objects.select_related("learner", "learner__learner_profile", "skill", "skill_result")
        .filter(credential_id=credential_id)
        .first()
    )
    if credential is None:
        return {
            "found": False,
            "valid": False,
            "status": "not_found",
            "credential_id": credential_id,
            "message": "No credential matched this ID.",
        }

    # Check both signature validity AND whether stored JSON payload was altered
    recomputed_canonical = canonicalize_payload(credential.signed_payload or {})
    payload_intact = recomputed_canonical == credential.canonical_payload
    signature_valid = verify_signature(credential.canonical_payload, credential.signature)
    db_matches_payload = (
        credential.signed_payload.get("credential_id") == credential.credential_id
        and credential.signed_payload.get("subject_id") == str(credential.learner_id)
        and credential.signed_payload.get("skill_name") == credential.skill.skill_name
    )

    integrity_ok = bool(payload_intact and signature_valid and db_matches_payload)
    revoked = credential.is_revoked

    if not integrity_ok:
        status_label = "tampered"
        message = "Integrity check failed: the signed credential payload or signature has been modified."
        is_valid = False
    elif revoked:
        status_label = "revoked"
        message = "This credential was validly issued but has since been revoked."
        is_valid = False
    else:
        status_label = "valid"
        message = "Cryptographic signature verified. Credential is authentic and active."
        is_valid = True

    return {
        "found": True,
        "valid": is_valid,
        "status": status_label,
        "message": message,
        "credential_id": credential.credential_id,
        "integrity_verified": integrity_ok,
        "signature_valid": signature_valid,
        "payload_intact": payload_intact,
        "revoked": revoked,
        "revoked_at": credential.revoked_at.isoformat() if credential.revoked_at else None,
        "revocation_reason": credential.revocation_reason,
        "issued_at": credential.issued_at.isoformat(),
        "algorithm": credential.algorithm,
        "signing_key_id": credential.signing_key_id,
        "is_demo": credential.is_demo,
        "claims": {
            "subject_name": credential.signed_payload.get("subject_name"),
            "skill_name": credential.signed_payload.get("skill_name"),
            "skill_category": credential.signed_payload.get("skill_category"),
            "score": credential.signed_payload.get("score"),
            "skill_level": credential.signed_payload.get("skill_level"),
            "evidence_reference": credential.signed_payload.get("evidence_reference"),
            "evaluation_version": credential.signed_payload.get("evaluation_version"),
            "evaluation_mode": credential.signed_payload.get("evaluation_mode"),
            "issuer": credential.signed_payload.get("issuer"),
            "disclaimer": credential.signed_payload.get("disclaimer"),
        },
    }


@transaction.atomic
def revoke_credential(
    *,
    credential: Credential,
    actor,
    reason: str = "Revoked by authorized user.",
    request=None,
) -> Credential:
    """Revoke a previously issued credential and record an audit trail."""
    if not credential.is_revoked:
        credential.revoked_at = timezone.now()
        credential.revocation_reason = (reason or "Revoked by authorized user.")[:255]
        credential.save(update_fields=["revoked_at", "revocation_reason"])
        log_audit_event(
            user=actor,
            action="credential.revoked",
            relevant_object=f"Credential:{credential.credential_id}",
            metadata={"reason": credential.revocation_reason},
            request=request,
        )
    return credential
