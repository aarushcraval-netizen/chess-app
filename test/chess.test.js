import test from "node:test";
import assert from "node:assert/strict";
import { ChessGame, STARTING_FEN } from "../src/chess.js";

function play(game, ...moves) {
  for (const [from, to, promotion] of moves) {
    const move = game.move(from, to, promotion);
    assert.ok(move, `Expected legal move ${from}-${to}`);
  }
}

function perft(game, depth) {
  if (depth === 0) return 1;
  let nodes = 0;
  for (const move of game.allLegalMoves()) {
    assert.ok(game.move(move.from, move.to));
    nodes += perft(game, depth - 1);
    game.undo();
  }
  return nodes;
}

test("starts in the standard position with 20 legal moves", () => {
  const game = new ChessGame();
  assert.equal(STARTING_FEN.startsWith("rnbqkbnr"), true);
  assert.equal(game.allLegalMoves().length, 20);
});

test("generates the standard opening move tree", () => {
  assert.equal(perft(new ChessGame(), 3), 8902);
});

test("rejects moves that expose the king and accepts a legal opening", () => {
  const game = new ChessGame();
  assert.equal(game.move("e2", "e5"), null);
  assert.ok(game.move("e2", "e4"));
  assert.equal(game.turn, "b");
  assert.equal(game.allLegalMoves().length, 20);
});

test("recognizes checkmate and stalemate", () => {
  const mate = new ChessGame();
  play(mate, ["f2", "f3"], ["e7", "e5"], ["g2", "g4"], ["d8", "h4"]);
  assert.deepEqual(mate.status(), { type: "checkmate", winner: "b" });

  const stalemate = new ChessGame("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
  assert.deepEqual(stalemate.status(), { type: "stalemate" });
});

test("supports castling and removes castling rights after a rook moves", () => {
  const game = new ChessGame("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
  assert.ok(game.move("e1", "g1"));
  assert.equal(game.getPiece("f1")?.type, "r");
  assert.equal(game.getPiece("g1")?.type, "k");
  assert.ok(game.move("h8", "h7"));
  assert.equal(game.legalMoves("e8").some((move) => move.to === "g8"), false);
});

test("supports en passant and promotion", () => {
  const enPassant = new ChessGame();
  play(enPassant, ["e2", "e4"], ["a7", "a6"], ["e4", "e5"], ["d7", "d5"]);
  assert.ok(enPassant.move("e5", "d6"));
  assert.equal(enPassant.getPiece("d5"), null);

  const promotion = new ChessGame("7k/P7/8/8/8/8/8/7K w - - 0 1");
  assert.equal(promotion.legalMoves("a7").find((move) => move.to === "a8")?.promotion, true);
  assert.ok(promotion.move("a7", "a8", "n"));
  assert.equal(promotion.getPiece("a8")?.type, "n");
});

test("undo restores the prior turn and repetition history", () => {
  const game = new ChessGame();
  play(game,
    ["g1", "f3"], ["g8", "f6"], ["f3", "g1"], ["f6", "g8"],
    ["g1", "f3"], ["g8", "f6"], ["f3", "g1"], ["f6", "g8"]);
  assert.equal(game.status().reason, "Threefold repetition");
  assert.equal(game.undo(), true);
  assert.equal(game.turn, "b");
  assert.equal(game.status().type, "playing");
});

test("rejects malformed FEN positions", () => {
  assert.throws(() => new ChessGame("8/8/8/8/8/8/8/8 w - - 0 1"), /one king per side/);
});
