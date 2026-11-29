// Hand-written linear algebra primitives for the optimizer. No external math/linear-algebra
// library — this is the program's own-implementation requirement (plan.md FR-03, §1.7).

export function matVec(A, v) {
  return A.map((row) => dot(row, v));
}

export function dot(u, v) {
  if (u.length !== v.length) throw new Error('dot: vector length mismatch');
  let sum = 0;
  for (let i = 0; i < u.length; i++) sum += u[i] * v[i];
  return sum;
}

export function identity(n) {
  const I = [];
  for (let i = 0; i < n; i++) {
    const row = new Array(n).fill(0);
    row[i] = 1;
    I.push(row);
  }
  return I;
}

// Solves Ax = b via Gaussian elimination with partial pivoting. Used instead of computing
// a general matrix inverse, which is both slower and worse-conditioned for this purpose.
export function solveLinearSystem(A, b) {
  const n = A.length;
  if (b.length !== n) {
    throw new Error(`solveLinearSystem: b has length ${b.length}, expected ${n} to match A`);
  }
  // Work on copies so the caller's inputs are never mutated.
  const M = A.map((row) => row.slice());
  const y = b.slice();

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(M[row][col]) > maxAbs) {
        maxAbs = Math.abs(M[row][col]);
        pivotRow = row;
      }
    }
    if (maxAbs === 0) {
      throw new Error('solveLinearSystem: matrix is singular');
    }
    if (pivotRow !== col) {
      [M[col], M[pivotRow]] = [M[pivotRow], M[col]];
      [y[col], y[pivotRow]] = [y[pivotRow], y[col]];
    }

    for (let row = col + 1; row < n; row++) {
      const factor = M[row][col] / M[col][col];
      for (let k = col; k < n; k++) {
        M[row][k] -= factor * M[col][k];
      }
      y[row] -= factor * y[col];
    }
  }

  const x = new Array(n).fill(0);
  for (let row = n - 1; row >= 0; row--) {
    let sum = y[row];
    for (let col = row + 1; col < n; col++) {
      sum -= M[row][col] * x[col];
    }
    x[row] = sum / M[row][row];
  }
  return x;
}
