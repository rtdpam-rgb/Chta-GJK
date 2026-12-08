from PIL import Image
import pytest

from gulab_ai.pipeline import GulabImagePipeline, save_png


class FakeResult:
    images = [Image.new("RGB", (64, 64), "pink")]


class FakePipeline:
    def __call__(self, **kwargs):
        self.kwargs = kwargs
        return FakeResult()


def test_generate_uses_injected_pipeline():
    fake = FakePipeline()
    model = GulabImagePipeline("test-model", pipeline=fake)
    result = model.generate("A rose", width=512, height=512, steps=5)
    assert result.size == (64, 64)
    assert fake.kwargs["prompt"] == "A rose"


def test_empty_prompt_rejected():
    model = GulabImagePipeline("test-model", pipeline=FakePipeline())
    with pytest.raises(ValueError, match="Prompt"):
        model.generate("   ")


def test_oversized_dimensions_rejected():
    model = GulabImagePipeline("test-model", pipeline=FakePipeline())
    with pytest.raises(ValueError, match="Width and height"):
        model.generate("A rose", width=2048, height=2048)


def test_save_png(tmp_path):
    output = save_png(Image.new("RGB", (16, 16)), tmp_path / "nested" / "out.png")
    assert output.exists()
    assert output.read_bytes().startswith(b"\x89PNG")
