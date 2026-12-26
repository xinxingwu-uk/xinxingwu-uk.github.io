import Std

-- COS 533, Week 1. Keep this file open during class.
-- The four occurrences of sorry mark unfinished work.
-- Symbols to copy if needed:   ·   ∧   →   ⊢
-- Work from top to bottom. Inspect each goal just after "by".

-- 1. Sizes, types and values
#eval 3 * 8
#check (24 : Nat)
#check true
#check (2 + 2 = 4)

def slices (boxes : Nat) : Nat :=
  boxes * 8

#check slices
#eval slices 3
#eval slices 0

-- 2. The counter at the gym
def oldRule (ticket badge : Bool) : Bool :=
  ticket || badge

#eval oldRule false false
#eval oldRule true true
#eval oldRule true false

def mayServe (ticket badge : Bool) : Bool :=
  ticket && badge

#eval mayServe false false
#eval mayServe false true
#eval mayServe true false
#eval mayServe true true

-- 3. Check the rule on one input.
example : mayServe true false = false := by
  rfl

-- 4. Prove a claim for every ticket. Split on ticket.
theorem noBadge (ticket : Bool) :
    mayServe ticket false = false := by
  sorry

-- 5. A ticket is one part of the evidence.
theorem ticketPart (T B : Prop) : T ∧ B → T := by
  intro h
  exact h.left

-- 6. Rebuild the evidence in the opposite order.
theorem swapChecks (T B : Prop) :
    T ∧ B → B ∧ T := by
  sorry

-- 7. Use a rule to produce a receipt R.
theorem issueReceipt (T B R : Prop)
    (issue : B ∧ T → R) : T ∧ B → R := by
  sorry

-- 8. Keep the original badge evidence as well.
theorem keepBadge (T B R : Prop)
    (issue : B ∧ T → R) : T ∧ B → R ∧ B := by
  sorry

-- Each line below displays a theorem and its type.
#check noBadge
#check swapChecks
#check issueReceipt
#check keepBadge
