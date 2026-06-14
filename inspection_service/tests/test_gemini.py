"""Tests for the Gemini image+text payload structure and mock fallbacks.

Runs with NO Gemini key: the "real path" tests fake the model so we can assert the
exact parts list we send, without calling the API. Run from the repo root:

    python inspection_service/tests/test_gemini.py      # plain runner
    pytest inspection_service/tests/test_gemini.py      # if pytest installed
"""
import base64
import os
import sys

# Make the repo root importable when run as a plain script.
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from inspection_service.services import gemini_client as gc  # noqa: E402

# A tiny valid JPEG (header + EOI), base64-encoded — stands in for a real photo.
JPEG_B64 = base64.b64encode(
    bytes.fromhex("ffd8ffe000104a46494600010100000100010000ffd9")
).decode()


class _FakeResp:
    def __init__(self, text):
        self.text = text


class _FakeModel:
    """Captures the parts/config we pass and returns a canned response (or raises)."""

    def __init__(self, return_text=None, raise_exc=None):
        self.return_text = return_text
        self.raise_exc = raise_exc
        self.last_parts = None
        self.last_config = None

    def generate_content(self, parts, generation_config=None):
        self.last_parts = parts
        self.last_config = generation_config
        if self.raise_exc:
            raise self.raise_exc
        return _FakeResp(self.return_text)


def _use_fake(monkeypatch_target, fake):
    """Force the 'real' Gemini path on and route _model() to our fake."""
    gc._ready = lambda: True  # bypass key/lib checks
    gc._model = lambda: fake


# ---------------------------------------------------------------- mock mode
def test_mock_verify_has_retry_instruction():
    # USE_GEMINI defaults to false -> mock path.
    out = gc.verify_step("sole_view", None)
    assert set(out) == {"pass", "reason", "retry_instruction"}
    assert out["pass"] is True

    fail = gc.verify_step("__force_fail__", None)
    assert fail["pass"] is False
    assert fail["retry_instruction"]  # non-empty guidance on failure
    print("OK  mock verify_step shape + force_fail")


def test_mock_analyze_has_healthcard_fields():
    out = gc.analyze_product([{"step_id": "sole_view", "image_base64": None}])
    for f in ("quality_score", "condition", "sole_wear", "damage", "usable",
              "repairable", "buyer_summary"):
        assert f in out, f
    print("OK  mock analyze_product fields")


# ------------------------------------------------------- real path (faked)
def test_verify_payload_uses_dynamic_step():
    fake = _FakeModel(return_text='{"pass": false, "reason": "blurry", "retry_instruction": "hold steady"}')
    _use_fake(gc, fake)
    # A DYNAMIC (Gemini-generated) step object drives the prompt — no backend lookup.
    step = {
        "step_id": "sole_wear_view",
        "title": "Sole wear view",
        "instruction": "Capture the soles of both shoes clearly.",
        "expected_visual_evidence": "Both soles are visible with tread wear and damage visible.",
    }
    out = gc.verify_step("sole_wear_view", JPEG_B64, step=step)
    # payload = [text prompt, inline image dict]
    assert isinstance(fake.last_parts[0], str)
    assert isinstance(fake.last_parts[1], dict)
    assert fake.last_parts[1]["mime_type"] == "image/jpeg"
    assert isinstance(fake.last_parts[1]["data"], (bytes, bytearray))  # raw bytes, NOT base64 str
    # the verification prompt uses the DYNAMIC step's title/instruction/evidence
    prompt = fake.last_parts[0]
    assert "Sole wear view" in prompt
    assert "Capture the soles of both shoes clearly." in prompt
    assert "tread wear" in prompt
    # forced JSON output
    assert fake.last_config == {"response_mime_type": "application/json"}
    assert out == {"pass": False, "reason": "blurry", "retry_instruction": "hold steady"}
    print("OK  verify_step uses dynamic step object")


def test_verify_payload_without_step_derives_from_id():
    fake = _FakeModel(return_text='{"pass": true, "reason": "ok", "retry_instruction": ""}')
    _use_fake(gc, fake)
    gc.verify_step("hinge_closeup", JPEG_B64)  # no step object
    prompt = fake.last_parts[0]
    # readable text derived from the id (humanized), not a backend predefined checklist
    assert "Hinge closeup" in prompt
    print("OK  verify_step derives readable text from step_id")


def test_analyze_payload_labels_each_image():
    fake = _FakeModel(return_text='{"quality_score": 50, "condition": "Usable"}')
    _use_fake(gc, fake)
    images = [
        {"step_id": "full_product_view", "image_base64": JPEG_B64, "title": "Full product view"},
        {"step_id": "sole_wear_view", "image_base64": JPEG_B64, "title": "Sole wear view"},
        {"step_id": "label_or_identity_view", "image_base64": None},  # skipped (no bytes)
    ]
    out = gc.analyze_product(images)
    parts = fake.last_parts
    # [prompt, label, img, label, img]  -> 2 usable images, the null one skipped
    assert isinstance(parts[0], str)
    assert sum(1 for p in parts if isinstance(p, dict)) == 2
    labels = [p for p in parts[1:] if isinstance(p, str)]
    # dynamic step_id + dynamic title carried on each image
    assert any("full_product_view" in l and "Full product view" in l for l in labels)
    assert any("sole_wear_view" in l and "Sole wear view" in l for l in labels)
    # each label sits immediately before an image part
    assert isinstance(parts[1], str) and isinstance(parts[2], dict)
    assert fake.last_config == {"response_mime_type": "application/json"}
    # merged with mock defaults so all health-card fields survive
    assert out["quality_score"] == 50 and "usable" in out
    print("OK  analyze_product labels each image")


def test_defensive_parse_and_no_500_on_error():
    # response wrapped in ```json fences -> still parsed
    fake = _FakeModel(return_text='```json\n{"pass": true, "reason": "ok"}\n```')
    _use_fake(gc, fake)
    out = gc.verify_step("sole_view", JPEG_B64)
    assert out["pass"] is True and "retry_instruction" in out

    # model raises -> we fall back to mock, never propagate
    boom = _FakeModel(raise_exc=RuntimeError("api down"))
    _use_fake(gc, boom)
    safe = gc.verify_step("sole_view", JPEG_B64)
    assert safe["pass"] is True  # mock pass, no exception
    safe2 = gc.analyze_product([{"step_id": "sole_view", "image_base64": JPEG_B64}])
    assert "quality_score" in safe2
    print("OK  defensive parse + error fallback (no 500)")


if __name__ == "__main__":
    test_mock_verify_has_retry_instruction()
    test_mock_analyze_has_healthcard_fields()
    test_verify_payload_uses_dynamic_step()
    test_verify_payload_without_step_derives_from_id()
    test_analyze_payload_labels_each_image()
    test_defensive_parse_and_no_500_on_error()
    print("\nALL GEMINI TESTS PASSED")
