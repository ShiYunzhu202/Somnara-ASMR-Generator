#!/usr/bin/env python3
"""
Convert a trained PyTorch TCN checkpoint into C arrays for
firmware/t5ai-sleep-box/model_weights.h.

Expected checkpoint keys (adjust if your model naming differs):
  conv0.weight   : [8, 3, 5]
  conv0.bias     : [8]
  conv1.weight   : [8, 8, 5]
  conv1.bias     : [8]
  conv2.weight   : [8, 8, 5]
  conv2.bias     : [8]
  conv3.weight   : [8, 8, 5]
  conv3.bias     : [8]
  conv4.weight   : [8, 8, 5]
  conv4.bias     : [8]
  dense.weight   : [4, 8]
  dense.bias     : [4]

Usage:
  python tools/convert_tcn.py --checkpoint tcn_sleep.pth \
        --out firmware/t5ai-sleep-box/model_weights.h
"""

import argparse
import numpy as np


def format_array(name: str, arr: np.ndarray, per_row: int = 8) -> str:
    """Return a C-style static const float array declaration."""
    flat = arr.flatten().astype(np.float32)
    lines = [f"static const float {name}[{flat.size}] = {{"]
    row = []
    for i, v in enumerate(flat):
        row.append(f"{v:.6f}f")
        if (i + 1) % per_row == 0:
            lines.append("    " + ", ".join(row) + ",")
            row = []
    if row:
        lines.append("    " + ", ".join(row) + ",")
    lines[-1] = lines[-1].rstrip(",")
    lines.append("};")
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="Convert PyTorch TCN to C arrays")
    parser.add_argument("--checkpoint", required=True, help="PyTorch .pth / .pt file")
    parser.add_argument("--out", required=True, help="Output model_weights.h path")
    args = parser.parse_args()

    import torch

    ckpt = torch.load(args.checkpoint, map_location="cpu", weights_only=True)
    if "state_dict" in ckpt:
        state = ckpt["state_dict"]
    elif "model" in ckpt:
        state = ckpt["model"]
    else:
        state = ckpt

    def get_tensor(key: str, shape: tuple) -> np.ndarray:
        if key not in state:
            raise KeyError(f"Missing key '{key}' in checkpoint. Available: {list(state.keys())}")
        t = state[key].detach().cpu().numpy()
        if t.shape != shape:
            raise ValueError(f"Expected {key} shape {shape}, got {t.shape}")
        return t

    # Hyperparameters must match config.h
    FILTERS = 8
    IN_CH = 3
    KERNEL = 5
    STAGES = 4
    OUT_CLASSES = 4

    conv0_w = get_tensor("conv0.weight", (FILTERS, IN_CH, KERNEL))
    conv0_b = get_tensor("conv0.bias", (FILTERS,))

    conv_ws = []
    conv_bs = []
    for s in range(STAGES):
        conv_ws.append(get_tensor(f"conv{s+1}.weight", (FILTERS, FILTERS, KERNEL)))
        conv_bs.append(get_tensor(f"conv{s+1}.bias", (FILTERS,)))

    dense_w = get_tensor("dense.weight", (OUT_CLASSES, FILTERS))
    dense_b = get_tensor("dense.bias", (OUT_CLASSES,))

    lines = [
        "/**",
        " * @file model_weights.h",
        " * @brief Auto-generated TCN weights from PyTorch checkpoint.",
        f" * Source: {args.checkpoint}",
        " */",
        "",
        "#ifndef __MODEL_WEIGHTS_H__",
        "#define __MODEL_WEIGHTS_H__",
        "",
        '#include <Arduino.h>',
        "",
        "// -------------------- Input projection conv --------------------",
        format_array("conv0_weight", conv0_w),
        "",
        format_array("conv0_bias", conv0_b),
        "",
        "// -------------------- Residual TCN blocks --------------------",
    ]

    lines.append("static const float conv_weight[4][8 * 8 * 5] = {")
    for s in range(STAGES):
        flat = conv_ws[s].flatten().astype(np.float32)
        row_text = ", ".join(f"{v:.6f}f" for v in flat)
        lines.append(f"    {{{row_text}}},")
    lines[-1] = lines[-1].rstrip(",")
    lines.append("};")
    lines.append("")

    lines.append("static const float conv_bias[4][8] = {")
    for s in range(STAGES):
        flat = conv_bs[s].flatten().astype(np.float32)
        row_text = ", ".join(f"{v:.6f}f" for v in flat)
        lines.append(f"    {{{row_text}}},")
    lines[-1] = lines[-1].rstrip(",")
    lines.append("};")
    lines.append("")

    lines.extend([
        "// -------------------- Classification head --------------------",
        format_array("dense_weight", dense_w),
        "",
        format_array("dense_bias", dense_b),
        "",
        "#endif /* __MODEL_WEIGHTS_H__ */",
        "",
    ])

    with open(args.out, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    print(f"Wrote {args.out}")
    print(f"  conv0_weight: {conv0_w.shape}")
    for s in range(STAGES):
        print(f"  conv{s+1}_weight: {conv_ws[s].shape}")
    print(f"  dense_weight: {dense_w.shape}")


if __name__ == "__main__":
    main()
