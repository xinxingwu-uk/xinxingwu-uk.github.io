
// Step 1: Prepare three secret words
const words = [
    {
        word: "piano",
        hard: "I have keys but cannot open doors.",
        easy: "I am a musical instrument with black and white keys."
    },
    {
        word: "computer",
        hard: "I can remember many things, but I cannot think like a human.",
        easy: "You use me to write programs and browse the Internet."
    },
    {
        word: "moon",
        hard: "I shine at night, but my light is borrowed.",
        easy: "I am Earth's natural satellite."
    }
];

// Step 2: Initialize game variables
let currentWord = 0;
let score = 0;
let solved = false;

// Step 3: Display the hard clue
function showClue() {
    solved = false;

    document.getElementById("clueType").textContent =
        "Hard Clue";

    document.getElementById("clue").textContent =
        words[currentWord].hard;

    document.getElementById("round").textContent =
        "Word: " + (currentWord + 1) + " / " + words.length;

    document.getElementById("guess").value = "";
    document.getElementById("guess").disabled = false;
    document.getElementById("feedback").textContent = "";
    document.getElementById("nextButton").hidden = true;
}

// Step 4: Check the player's guess
function checkGuess() {

    if (solved || currentWord >= words.length) {
        return;
    }

    let guess = document.getElementById("guess")
                        .value.trim().toLowerCase();

    let feedback = document.getElementById("feedback");

    if (guess === "") {
        feedback.textContent = "Please enter a word!";
        feedback.style.color = "orange";
        return;
    }

    if (guess === words[currentWord].word) {

        // Correct guess
        score++;
        solved = true;

        feedback.textContent = "Correct! Great job!";
        feedback.style.color = "green";

        document.getElementById("score").textContent =
            "Score: " + score;

        document.getElementById("guess").disabled = true;
        document.getElementById("nextButton").hidden = false;

    } else {

        // Wrong guess: reveal the easy clue
        feedback.textContent = "Wrong guess! Try again.";
        feedback.style.color = "red";

        document.getElementById("clueType").textContent =
            "Easy Clue";

        document.getElementById("clue").textContent =
            words[currentWord].easy;

        document.getElementById("guess").value = "";
    }
}

// Step 5: Move to the next word
function nextWord() {
    currentWord++;

    if (currentWord < words.length) {
        showClue();
    } else {
        document.getElementById("clueType").textContent =
            "Game Over!";

        document.getElementById("clue").textContent =
            "Final Score: " + score + " / " + words.length;

        document.getElementById("feedback").textContent =
            "Congratulations! You completed the game.";

        document.getElementById("nextButton").hidden = true;
        document.getElementById("guess").disabled = true;
    }
}

// Step 6: Restart the game
function restartGame() {
    currentWord = 0;
    score = 0;

    document.getElementById("score").textContent =
        "Score: 0";

    showClue();
}

// Start the game
showClue();
