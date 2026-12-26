
// Get the canvas
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreText = document.getElementById("score");

let score = 0;

// Create the basket
const basket = {
    x: 200,
    y: 360,
    width: 100,
    height: 25,
    speed: 6
};

// Create the ball
const ball = {
    x: 250,
    y: 12,
    radius: 12,
    speed: 3
};

// Store keyboard states
const keys = {};

// 1. Keyboard controls
window.addEventListener("keydown", function(event) {
    if (event.key === "ArrowLeft" ||
        event.key === "ArrowRight") {
        event.preventDefault();
        keys[event.key] = true;
    }
});

window.addEventListener("keyup", function(event) {
    keys[event.key] = false;
});

window.addEventListener("blur", function() {
    keys.ArrowLeft = keys.ArrowRight = false;
});

// 2. Draw the basket
function drawBasket() {
    ctx.fillStyle = "brown";
    ctx.fillRect(
        basket.x,
        basket.y,
        basket.width,
        basket.height
    );
}

// 3. Draw the ball
function drawBall() {
    ctx.beginPath();
    ctx.arc(
        ball.x,
        ball.y,
        ball.radius,
        0,
        Math.PI * 2
    );
    ctx.fillStyle = "orange";
    ctx.fill();
}

// 4. Move the basket
function moveBasket() {
    if (keys.ArrowLeft) {
        basket.x -= basket.speed;
    }

    if (keys.ArrowRight) {
        basket.x += basket.speed;
    }

    // Keep the basket inside the canvas
    basket.x = Math.max(
        0,
        Math.min(
            canvas.width - basket.width,
            basket.x
        )
    );
}

// 5. Generate a new ball
function resetBall() {
    ball.x = ball.radius + Math.random() *
        (canvas.width - 2 * ball.radius);

    ball.y = ball.radius;
}

// 6. Move the ball and detect a catch
function moveBall() {
    const previousY = ball.y;
    ball.y += ball.speed;

    // Check whether the basket catches the ball
    if (
        previousY + ball.radius <= basket.y &&
        ball.y + ball.radius >= basket.y &&
        ball.x >= basket.x &&
        ball.x <= basket.x + basket.width
    ) {
        score++;
        scoreText.textContent = score;
        resetBall();
    }

    // Check whether the ball is missed
    else if (ball.y - ball.radius > canvas.height) {
        resetBall();
    }
}

// 7. Game loop
function gameLoop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    moveBasket();
    moveBall();

    drawBasket();
    drawBall();

    requestAnimationFrame(gameLoop);
}

// 8. Restart the game
document.getElementById("restart")
    .addEventListener("click", function() {
        score = 0;
        scoreText.textContent = score;
        basket.x = 200;
        resetBall();
    });

// Start the game
resetBall();
gameLoop();
