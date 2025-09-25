const socket = io();

const digits = document.querySelectorAll(".digit");
const winnerDiv = document.getElementById("winner");

function animateDigits(number, callback) {
  const numStr = number.toString().padStart(4, "0");
  let completed = 0;

  digits.forEach((digit, index) => {
    let i = 0;
    const interval = setInterval(() => {
      digit.textContent = Math.floor(Math.random() * 10);
      i++;
      if (i > 30 + index * 8) {
        digit.textContent = numStr[index];
        clearInterval(interval);
        completed++;
        if (completed === digits.length && callback) {
          callback();
        }
      }
    }, 150);
  });
}

socket.on("mostrarGanador", (data) => {
  animateDigits(data.number, () => {
    winnerDiv.textContent = `El ganador de hoy es ${data.name} con el número ${data.number} 🎉`;
    winnerDiv.style.opacity = 0;
    winnerDiv.style.transition = "opacity 1s ease-in-out";
    setTimeout(() => {
      winnerDiv.style.opacity = 1;
    }, 100);
  });
});
