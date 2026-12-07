import unittest

import torch
from torch import nn

from ai_platform.training import build_lr_scheduler, train_accumulated_step


class ToyClassifier(nn.Module):
    def __init__(self):
        super().__init__()
        self.layer = nn.Linear(2, 2)

    def forward(self, inputs, targets=None):
        logits = self.layer(inputs)
        loss = nn.functional.cross_entropy(logits, targets) if targets is not None else None
        return logits, loss


class TrainingRuntimeTests(unittest.TestCase):
    def test_gradient_accumulation_runs_one_optimizer_step(self):
        torch.manual_seed(4)
        model = ToyClassifier()
        optimizer = torch.optim.SGD(model.parameters(), lr=0.1)
        batches = [
            (torch.tensor([[1.0, 0.0]]), torch.tensor([0])),
            (torch.tensor([[0.0, 1.0]]), torch.tensor([1])),
        ]
        before = model.layer.weight.detach().clone()
        index = {"value": 0}

        def batch():
            result = batches[index["value"]]
            index["value"] += 1
            return result

        loss = train_accumulated_step(
            model, optimizer, batch, "cpu",
            gradient_accumulation_steps=2, precision="fp32",
        )
        self.assertGreater(loss, 0)
        self.assertEqual(index["value"], 2)
        self.assertFalse(torch.equal(before, model.layer.weight.detach()))

    def test_cpu_falls_back_safely_when_low_precision_requested(self):
        model = ToyClassifier()
        optimizer = torch.optim.SGD(model.parameters(), lr=0.1)
        inputs = torch.tensor([[1.0, 0.0]])
        targets = torch.tensor([0])
        loss = train_accumulated_step(
            model, optimizer, lambda: (inputs, targets), "cpu", precision="bf16"
        )
        self.assertTrue(torch.isfinite(torch.tensor(loss)))

    def test_cosine_schedule_warms_up_and_decays(self):
        parameter = nn.Parameter(torch.tensor(1.0))
        optimizer = torch.optim.SGD([parameter], lr=1.0)
        scheduler = build_lr_scheduler(
            optimizer, total_steps=5, warmup_steps=2,
            schedule="cosine", min_lr_ratio=0.2,
        )
        rates = [optimizer.param_groups[0]["lr"]]
        for _ in range(5):
            optimizer.step()
            scheduler.step()
            rates.append(optimizer.param_groups[0]["lr"])
        self.assertAlmostEqual(rates[0], 0.5, places=6)
        self.assertAlmostEqual(rates[1], 1.0, places=6)
        self.assertAlmostEqual(rates[-1], 0.2, places=6)
        self.assertTrue(all(left >= right for left, right in zip(rates[1:], rates[2:])))

    def test_invalid_runtime_settings_are_rejected(self):
        parameter = nn.Parameter(torch.tensor(1.0))
        optimizer = torch.optim.SGD([parameter], lr=1.0)
        with self.assertRaises(ValueError):
            build_lr_scheduler(optimizer, total_steps=4, warmup_steps=4)
        with self.assertRaises(ValueError):
            build_lr_scheduler(optimizer, total_steps=4, schedule="linear")
        model = ToyClassifier()
        with self.assertRaises(ValueError):
            train_accumulated_step(
                model, torch.optim.SGD(model.parameters(), lr=0.1),
                lambda: (torch.ones(1, 2), torch.tensor([0])),
                "cpu", gradient_accumulation_steps=0,
            )


if __name__ == "__main__":
    unittest.main()
