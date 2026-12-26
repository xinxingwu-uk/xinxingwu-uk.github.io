// COS533 Lab 03 | The locker dial
// Complete the landing-position test and the Euclidean remainder. Count candidate clicks from 1 through m − 1. Count the final division with remainder zero.
// Keep solve(input) and the output field names. Use only the supplied classroom data.
// Replace each todo(...) call with your expression. Save the file and upload it.
// Output fields: trial, euclid, trials, divisions.

function solve({a,m}) {
  let trial = null, trials = 0;
  for (let i=1; i<m; i++) {
    trials++;
    if (todo("Check whether a times i has remainder 1 modulo m.")) { trial=i; break; }
  }
  let r=m, s=a%m, u=0, v=1, divisions=0;
  while (s !== 0) {
    const q=Math.floor(r/s);
    const rem=todo("Find the remainder when r is divided by s.");
    [r,s]=[s,rem];
    [u,v]=[v,u-q*v];
    divisions++;
  }
  return {trial, euclid:r===1 ? (u%m+m)%m : null, trials, divisions};
}

function todo(hint) {
  throw new Error("Finish this step in your starter file. " + hint);
}
