#!/usr/bin/env python3
"""Optional independent LP interior-margin oracle (requires numpy, scipy)."""
import json
import sys

import numpy as np
from scipy.optimize import linprog

cases = json.load(sys.stdin)
counts = {"positive": 0, "separated": 0, "near-zero": 0}
mismatches = []
for i, case in enumerate(cases):
    # World planes have unit normal. Maximize t, the minimum signed inward
    # distance to every face of both solids. A strictly positive optimum
    # means they enclose a common ball; negative means separated.
    p = np.array(case["planes"])
    matrix = np.column_stack([p[:, :3], np.ones(len(p))])
    result = linprog([0, 0, 0, -1], A_ub=matrix, b_ub=p[:, 3],
                     bounds=[(None, None)] * 4, method="highs")
    if not result.success:
        raise RuntimeError(result.message)
    margin = result.x[3]
    if margin > 4e-6:
        counts["positive"] += 1
    elif margin < -4e-6:
        counts["separated"] += 1
    else:
        counts["near-zero"] += 1
    if ((margin > 4e-6 and not case["overlap"])
            or (margin < -4e-6 and case["overlap"])
            or (case["kind"] == "actual-support" and case["gap"] == 0 and case["overlap"])
            or case["overlap"] != case["reverse"]):
        mismatches.append((i, case["kind"], case["gap"], margin, case["overlap"], case["reverse"]))
print("Independent LP oracle:", len(cases), "cases;", counts, "; discrepancies:", len(mismatches))
for mismatch in mismatches[:10]:
    print(mismatch)
if mismatches:
    sys.exit(1)
