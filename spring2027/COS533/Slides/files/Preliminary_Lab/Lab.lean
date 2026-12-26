import Std

-- Name:
-- A campus equipment desk lends a kit only when both conditions hold.
-- The student has a reservation and has completed training.

-- A. Lean program and checks
-- The starter is deliberately wrong. Run it, identify the failing
-- rows, then repair canBorrow without changing its name or inputs.
def canBorrow (reserved trained : Bool) : Bool :=
  reserved || trained

#eval canBorrow false false
#eval canBorrow false true
#eval canBorrow true false
#eval canBorrow true true

/-
Before repair, the four outputs in the order above were ...
After repair, they were ...
One input that exposed the error was ... because ...
-/

-- B. Written proof
-- R means reserved, T means trained, and K means a kit is ready.
-- Assume that the desk has supplied the rule prepare : T → K.
-- In this model, training lets staff prepare a kit. Lending still
-- requires both a reservation and training.
-- Prove in words that R ∧ T → K ∧ R under that rule.
/-
My argument:
...
-/

-- C. Lean proof
-- Keep the statement as given and replace sorry with tactics.
theorem readyWithReservation (R T K : Prop)
    (prepare : T → K) : R ∧ T → K ∧ R := by
  sorry

-- Explain one thing this theorem does not establish about the desk.
-- My answer:
