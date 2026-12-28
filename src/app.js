import { ChessGame, coordsToSquare, squareToCoords } from "./chess.js";

const symbols = {
  w: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
  b: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" },
};
const promotionNames = { q: "Queen", r: "Rook", b: "Bishop", n: "Knight" };

const boardElement = document.querySelector("#board");
const statusText = document.querySelector("#status-text");
const statusElement = document.querySelector("#game-status");
const moveList = document.querySelector("#move-list");
const moveCount = document.querySelector("#move-count");
const undoButton = document.querySelector("#undo");
const promotionDialog = document.querySelector("#promotion-dialog");
const promotionChoices = document.querySelector("#promotion-choices");
const playerBars = { w: document.querySelector("#white-player"), b: document.querySelector("#black-player") };

let game = new ChessGame();
let selected = null;
let orientation = "w";
let lastMove = null;
let pendingPromotion = null;

function render() {
  renderBoard();
  renderStatus();
  renderMoves();
  undoButton.disabled = game.moves.length === 0;
}

function renderBoard() {
  boardElement.replaceChildren();
  const check = game.isCheck(game.turn) ? game.turn : null;
  const ranks = orientation === "w" ? [...Array(8).keys()] : [...Array(8).keys()].reverse();
  const files = orientation === "w" ? [...Array(8).keys()] : [...Array(8).keys()].reverse();
  const legalMoves = selected ? game.legalMoves(selected) : [];

  for (const row of ranks) {
    for (const col of files) {
      const squareName = coordsToSquare(row, col);
      const piece = game.getPiece(squareName);
      const button = document.createElement("button");
      button.type = "button";
      button.className = `square ${(row + col) % 2 ? "dark" : "light"}`;
      button.dataset.square = squareName;
      button.setAttribute("role", "gridcell");
      button.setAttribute("aria-label", `${squareName}${piece ? `, ${piece.color === "w" ? "white" : "black"} ${piece.name}` : ""}`);
      if (squareName === selected) button.classList.add("selected");
      if (lastMove?.includes(squareName)) button.classList.add("last-move");
      if (piece?.type === "k" && piece.color === check) button.classList.add("in-check");

      const targetMove = legalMoves.find((move) => move.to === squareName);
      if (targetMove) {
        button.classList.add("legal-target");
        if (piece || targetMove.enPassant) button.classList.add("legal-capture");
        else {
          const dot = document.createElement("span");
          dot.className = "move-dot";
          dot.setAttribute("aria-hidden", "true");
          button.append(dot);
        }
      }
      if (piece) {
        const span = document.createElement("span");
        span.className = `piece ${piece.color === "w" ? "white" : "black"}`;
        span.textContent = symbols[piece.color][piece.type];
        span.setAttribute("aria-hidden", "true");
        button.append(span);
      }
      const isBottom = orientation === "w" ? row === 7 : row === 0;
      const isLeft = orientation === "w" ? col === 0 : col === 7;
      if (isLeft) {
        const rank = document.createElement("span");
        rank.className = "coordinate rank";
        rank.textContent = String(8 - row);
        rank.setAttribute("aria-hidden", "true");
        button.append(rank);
      }
      if (isBottom) {
        const file = document.createElement("span");
        file.className = "coordinate file";
        file.textContent = "abcdefgh"[col];
        file.setAttribute("aria-hidden", "true");
        button.append(file);
      }
      button.addEventListener("click", () => handleSquare(squareName));
      boardElement.append(button);
    }
  }
}

function renderStatus() {
  const state = game.status();
  statusElement.classList.toggle("urgent", state.type === "check" || state.type === "checkmate");
  playerBars.w.classList.toggle("active", state.type === "playing" || state.type === "check" ? state.turn === "w" : false);
  playerBars.b.classList.toggle("active", state.type === "playing" || state.type === "check" ? state.turn === "b" : false);

  if (state.type === "playing") statusText.textContent = `${state.turn === "w" ? "White" : "Black"} to move`;
  else if (state.type === "check") statusText.textContent = `${state.turn === "w" ? "White" : "Black"} is in check`;
  else if (state.type === "checkmate") statusText.textContent = `Checkmate — ${state.winner === "w" ? "White" : "Black"} wins`;
  else if (state.type === "stalemate") statusText.textContent = "Draw by stalemate";
  else statusText.textContent = `Draw — ${state.reason}`;
}

function renderMoves() {
  moveList.replaceChildren();
  if (game.moves.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-moves";
    empty.textContent = "Your first move is waiting.";
    moveList.append(empty);
    moveCount.textContent = "0 MOVES";
    return;
  }
  for (let i = 0; i < game.moves.length; i += 2) {
    const row = document.createElement("li");
    const number = document.createElement("span");
    number.className = "move-number";
    number.textContent = `${Math.floor(i / 2) + 1}.`;
    row.append(number);
    for (const index of [i, i + 1]) {
      const entry = document.createElement("span");
      entry.className = `move-entry${index === game.moves.length - 1 ? " latest" : ""}`;
      entry.textContent = game.moves[index]?.notation ?? "";
      row.append(entry);
    }
    moveList.append(row);
  }
  moveList.lastElementChild?.scrollIntoView({ block: "nearest" });
  moveCount.textContent = `${game.moves.length} ${game.moves.length === 1 ? "MOVE" : "MOVES"}`;
}

function handleSquare(square) {
  const piece = game.getPiece(square);
  if (selected) {
    const candidate = game.legalMoves(selected).find((move) => move.to === square);
    if (candidate) {
      if (candidate.promotion) {
        pendingPromotion = { from: selected, to: square };
        showPromotionDialog(game.turn);
        selected = null;
        renderBoard();
        return;
      }
      playMove(selected, square);
      return;
    }
  }
  selected = piece?.color === game.turn ? square : null;
  renderBoard();
}

function playMove(from, to, promotion) {
  const move = game.move(from, to, promotion);
  if (!move) return;
  lastMove = [move.from, move.to];
  selected = null;
  render();
}

function showPromotionDialog(color) {
  promotionChoices.replaceChildren();
  for (const type of ["q", "r", "b", "n"]) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "promotion-choice";
    button.textContent = symbols[color][type];
    button.setAttribute("aria-label", promotionNames[type]);
    button.addEventListener("click", () => {
      promotionDialog.close();
      if (pendingPromotion) playMove(pendingPromotion.from, pendingPromotion.to, type);
      pendingPromotion = null;
    });
    promotionChoices.append(button);
  }
  promotionDialog.showModal();
  promotionChoices.querySelector("button")?.focus();
}

document.querySelector("#new-game").addEventListener("click", () => {
  game = new ChessGame();
  selected = null;
  lastMove = null;
  orientation = "w";
  if (promotionDialog.open) promotionDialog.close();
  pendingPromotion = null;
  render();
});

undoButton.addEventListener("click", () => {
  if (!game.undo()) return;
  lastMove = game.moves.length ? [game.moves.at(-1).from, game.moves.at(-1).to] : null;
  selected = null;
  render();
});

document.querySelector("#flip").addEventListener("click", () => {
  orientation = orientation === "w" ? "b" : "w";
  renderBoard();
});

promotionDialog.addEventListener("cancel", () => {
  pendingPromotion = null;
});

render();
