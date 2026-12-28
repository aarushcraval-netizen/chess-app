export const STARTING_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const FILES = "abcdefgh";
const PIECE_NAMES = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

function colorOf(piece) {
  return piece === piece.toUpperCase() ? "w" : "b";
}

function squareName(row, col) {
  return `${FILES[col]}${8 - row}`;
}

function squareCoords(square) {
  if (!/^[a-h][1-8]$/.test(square)) throw new Error(`Invalid square: ${square}`);
  return [8 - Number(square[1]), FILES.indexOf(square[0])];
}

function copyState(state) {
  return {
    board: state.board.map((row) => row.slice()),
    turn: state.turn,
    castling: { ...state.castling },
    enPassant: state.enPassant,
    halfmove: state.halfmove,
    fullmove: state.fullmove,
  };
}

function fenToState(fen) {
  const [placement, turn, castling, enPassant, halfmove = "0", fullmove = "1"] = fen.trim().split(/\s+/);
  const rows = placement?.split("/");
  if (rows?.length !== 8 || !["w", "b"].includes(turn) || !/^(?:-|K?Q?k?q?)$/.test(castling ?? "")) {
    throw new Error("Invalid FEN position");
  }
  const board = rows.map((row) => {
    const parsed = [];
    for (const token of row) {
      if (/^[1-8]$/.test(token)) parsed.push(...Array(Number(token)).fill(null));
      else if (/^[prnbqkPRNBQK]$/.test(token)) parsed.push(token);
      else throw new Error("Invalid FEN piece placement");
    }
    if (parsed.length !== 8) throw new Error("Invalid FEN row width");
    return parsed;
  });
  if (!["-", ...Array.from({ length: 8 }, (_, i) => `${FILES[i]}3`), ...Array.from({ length: 8 }, (_, i) => `${FILES[i]}6`)].includes(enPassant)) {
    throw new Error("Invalid FEN en passant square");
  }
  const kings = { w: 0, b: 0 };
  for (const row of board) for (const piece of row) if (piece?.toLowerCase() === "k") kings[colorOf(piece)]++;
  if (kings.w !== 1 || kings.b !== 1) throw new Error("FEN position must contain one king per side");
  return {
    board,
    turn,
    castling: Object.fromEntries(["K", "Q", "k", "q"].map((right) => [right, castling.includes(right)])),
    enPassant: enPassant === "-" ? null : enPassant,
    halfmove: Math.max(0, Number.parseInt(halfmove, 10) || 0),
    fullmove: Math.max(1, Number.parseInt(fullmove, 10) || 1),
  };
}

function kingSquare(state, color) {
  const king = color === "w" ? "K" : "k";
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) if (state.board[row][col] === king) return [row, col];
  }
  throw new Error(`Position is missing the ${color === "w" ? "white" : "black"} king`);
}

function isAttacked(state, row, col, byColor) {
  const board = state.board;
  const pawn = byColor === "w" ? "P" : "p";
  const pawnRow = row + (byColor === "w" ? 1 : -1);
  for (const dc of [-1, 1]) if (board[pawnRow]?.[col + dc] === pawn) return true;

  const knight = byColor === "w" ? "N" : "n";
  for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
    if (board[row + dr]?.[col + dc] === knight) return true;
  }

  const king = byColor === "w" ? "K" : "k";
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if ((dr || dc) && board[row + dr]?.[col + dc] === king) return true;
  }

  const sliders = [
    { directions: [[-1, 0], [1, 0], [0, -1], [0, 1]], pieces: byColor === "w" ? "RQ" : "rq" },
    { directions: [[-1, -1], [-1, 1], [1, -1], [1, 1]], pieces: byColor === "w" ? "BQ" : "bq" },
  ];
  for (const { directions, pieces } of sliders) {
    for (const [dr, dc] of directions) {
      let r = row + dr;
      let c = col + dc;
      while (board[r]?.[c] !== undefined) {
        const piece = board[r][c];
        if (piece) {
          if (pieces.includes(piece)) return true;
          break;
        }
        r += dr;
        c += dc;
      }
    }
  }
  return false;
}

function inCheck(state, color = state.turn) {
  const [row, col] = kingSquare(state, color);
  return isAttacked(state, row, col, color === "w" ? "b" : "w");
}

function applyUnchecked(state, move) {
  const [fromRow, fromCol] = squareCoords(move.from);
  const [toRow, toCol] = squareCoords(move.to);
  const piece = state.board[fromRow][fromCol];
  const captured = move.enPassant ? state.board[move.enPassant.captureRow][toCol] : state.board[toRow][toCol];
  const promotion = move.promotion === true ? "q" : move.promotion;

  state.board[fromRow][fromCol] = null;
  if (move.enPassant) state.board[move.enPassant.captureRow][toCol] = null;
  state.board[toRow][toCol] = promotion ? (state.turn === "w" ? promotion.toUpperCase() : promotion) : piece;

  if (piece.toLowerCase() === "k" && Math.abs(toCol - fromCol) === 2) {
    const rookFrom = toCol > fromCol ? 7 : 0;
    const rookTo = toCol > fromCol ? toCol - 1 : toCol + 1;
    state.board[toRow][rookTo] = state.board[toRow][rookFrom];
    state.board[toRow][rookFrom] = null;
  }

  if (piece.toLowerCase() === "k") {
    state.castling[state.turn === "w" ? "K" : "k"] = false;
    state.castling[state.turn === "w" ? "Q" : "q"] = false;
  }
  if (piece.toLowerCase() === "r") {
    if (move.from === "a1") state.castling.Q = false;
    if (move.from === "h1") state.castling.K = false;
    if (move.from === "a8") state.castling.q = false;
    if (move.from === "h8") state.castling.k = false;
  }
  if (captured?.toLowerCase() === "r") {
    if (move.to === "a1") state.castling.Q = false;
    if (move.to === "h1") state.castling.K = false;
    if (move.to === "a8") state.castling.q = false;
    if (move.to === "h8") state.castling.k = false;
  }

  state.enPassant = piece.toLowerCase() === "p" && Math.abs(toRow - fromRow) === 2
    ? squareName((fromRow + toRow) / 2, fromCol)
    : null;
  state.halfmove = piece.toLowerCase() === "p" || captured ? 0 : state.halfmove + 1;
  if (state.turn === "b") state.fullmove++;
  state.turn = state.turn === "w" ? "b" : "w";
}

function positionKey(state) {
  return `${state.board.map((row) => row.map((piece) => piece ?? ".").join("")).join("/")},${state.turn},${Object.entries(state.castling).filter(([, value]) => value).map(([key]) => key).join("") || "-"},${state.enPassant ?? "-"}`;
}

export class ChessGame {
  constructor(fen = STARTING_FEN) {
    this.state = fenToState(fen);
    this.snapshots = [copyState(this.state)];
    this.moves = [];
    this.positions = new Map([[positionKey(this.state), 1]]);
  }

  get board() {
    return this.state.board.map((row) => row.slice());
  }

  get turn() {
    return this.state.turn;
  }

  get pieceNames() {
    return PIECE_NAMES;
  }

  getPiece(square) {
    const [row, col] = squareCoords(square);
    const piece = this.state.board[row][col];
    return piece ? { piece, color: colorOf(piece), type: piece.toLowerCase(), name: PIECE_NAMES[piece.toLowerCase()] } : null;
  }

  isCheck(color = this.state.turn) {
    return inCheck(this.state, color);
  }

  legalMoves(from) {
    const [row, col] = squareCoords(from);
    const piece = this.state.board[row][col];
    if (!piece || colorOf(piece) !== this.state.turn) return [];
    const moves = this.#pseudoMoves(from, piece);
    return moves.filter((move) => {
      const next = copyState(this.state);
      applyUnchecked(next, move);
      return !inCheck(next, colorOf(piece));
    });
  }

  allLegalMoves() {
    const moves = [];
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = this.state.board[row][col];
        if (piece && colorOf(piece) === this.state.turn) moves.push(...this.legalMoves(squareName(row, col)));
      }
    }
    return moves;
  }

  move(from, to, promotion = "q") {
    if (!["q", "r", "b", "n"].includes(promotion)) throw new Error("Promotion must be q, r, b, or n");
    const move = this.legalMoves(from).find((candidate) => candidate.to === to);
    if (!move) return null;
    const [fromRow, fromCol] = squareCoords(from);
    const [toRow] = squareCoords(to);
    const piece = this.state.board[fromRow][fromCol];
    const captured = move.enPassant ? "p" : this.state.board[squareCoords(to)[0]][squareCoords(to)[1]];
    const resolved = {
      ...move,
      piece: piece.toLowerCase(),
      color: this.state.turn,
      captured: captured?.toLowerCase() ?? null,
      promotion: move.promotion ? promotion : null,
    };
    applyUnchecked(this.state, resolved);
    const check = inCheck(this.state);
    const hasMoves = this.allLegalMoves().length > 0;
    const ending = !hasMoves ? (check ? "#" : " stalemate") : check ? "+" : "";
    const notation = `${from}${captured ? "x" : "-"}${to}${resolved.promotion ? `=${resolved.promotion.toUpperCase()}` : ""}${ending}`;
    this.moves.push({ ...resolved, notation });
    this.snapshots.push(copyState(this.state));
    const key = positionKey(this.state);
    this.positions.set(key, (this.positions.get(key) ?? 0) + 1);
    return this.moves[this.moves.length - 1];
  }

  undo() {
    if (this.moves.length === 0) return false;
    this.moves.pop();
    this.snapshots.pop();
    this.state = copyState(this.snapshots.at(-1));
    this.#rebuildPositions();
    return true;
  }

  status() {
    const checked = inCheck(this.state);
    const moves = this.allLegalMoves();
    if (moves.length === 0) return checked ? { type: "checkmate", winner: this.state.turn === "w" ? "b" : "w" } : { type: "stalemate" };
    if (this.#currentRepetitions() >= 3) return { type: "draw", reason: "Threefold repetition" };
    if (this.state.halfmove >= 100) return { type: "draw", reason: "Fifty-move rule" };
    if (this.#insufficientMaterial()) return { type: "draw", reason: "Insufficient material" };
    return checked ? { type: "check", turn: this.state.turn } : { type: "playing", turn: this.state.turn };
  }

  #pseudoMoves(from, piece) {
    const [row, col] = squareCoords(from);
    const color = colorOf(piece);
    const board = this.state.board;
    const moves = [];
    const add = (r, c, extra = {}) => {
      if (r < 0 || r > 7 || c < 0 || c > 7) return false;
      const target = board[r][c];
      if (target && colorOf(target) === color) return false;
      moves.push({ from, to: squareName(r, c), ...extra });
      return !target;
    };

    switch (piece.toLowerCase()) {
      case "p": {
        const direction = color === "w" ? -1 : 1;
        const startRow = color === "w" ? 6 : 1;
        const promotionRow = color === "w" ? 0 : 7;
        const oneRow = row + direction;
        if (board[oneRow]?.[col] === null) {
          add(oneRow, col, oneRow === promotionRow ? { promotion: true } : {});
          if (row === startRow && board[row + 2 * direction][col] === null) add(row + 2 * direction, col);
        }
        for (const dc of [-1, 1]) {
          const target = board[oneRow]?.[col + dc];
          const targetSquare = oneRow >= 0 && oneRow < 8 && col + dc >= 0 && col + dc < 8 ? squareName(oneRow, col + dc) : null;
          if (target && colorOf(target) !== color) add(oneRow, col + dc, oneRow === promotionRow ? { promotion: true } : {});
          else if (targetSquare && this.state.enPassant === targetSquare) {
            moves.push({ from, to: targetSquare, enPassant: { captureRow: row } });
          }
        }
        break;
      }
      case "n":
        for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) add(row + dr, col + dc);
        break;
      case "b":
      case "r":
      case "q": {
        const directions = [];
        if (piece.toLowerCase() !== "r") directions.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
        if (piece.toLowerCase() !== "b") directions.push([-1, 0], [1, 0], [0, -1], [0, 1]);
        for (const [dr, dc] of directions) {
          for (let step = 1; step < 8; step++) {
            if (!add(row + dr * step, col + dc * step)) break;
          }
        }
        break;
      }
      case "k": {
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr || dc) add(row + dr, col + dc);
        const homeRow = color === "w" ? 7 : 0;
        const enemy = color === "w" ? "b" : "w";
        const kingSide = color === "w" ? "K" : "k";
        const queenSide = color === "w" ? "Q" : "q";
        if (row === homeRow && col === 4 && !inCheck(this.state, color)) {
          if (this.state.castling[kingSide] && board[homeRow][7] === (color === "w" ? "R" : "r") && board[homeRow][5] === null && board[homeRow][6] === null && !isAttacked(this.state, homeRow, 5, enemy) && !isAttacked(this.state, homeRow, 6, enemy)) {
            add(homeRow, 6);
          }
          if (this.state.castling[queenSide] && board[homeRow][0] === (color === "w" ? "R" : "r") && board[homeRow][1] === null && board[homeRow][2] === null && board[homeRow][3] === null && !isAttacked(this.state, homeRow, 3, enemy) && !isAttacked(this.state, homeRow, 2, enemy)) {
            add(homeRow, 2);
          }
        }
        break;
      }
    }
    return moves;
  }

  #currentRepetitions() {
    return this.positions.get(positionKey(this.state)) ?? 0;
  }

  #rebuildPositions() {
    this.positions = new Map();
    for (const state of this.snapshots) {
      const key = positionKey(state);
      this.positions.set(key, (this.positions.get(key) ?? 0) + 1);
    }
  }

  #insufficientMaterial() {
    const pieces = [];
    for (const row of this.state.board) for (const piece of row) if (piece && piece.toLowerCase() !== "k") pieces.push(piece);
    if (pieces.length === 0) return true;
    if (pieces.some((piece) => ["p", "r", "q"].includes(piece.toLowerCase()))) return false;
    if (pieces.length === 1) return true;
    if (pieces.every((piece) => piece.toLowerCase() === "b")) {
      const squareColors = [];
      for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) if (this.state.board[row][col]?.toLowerCase() === "b") squareColors.push((row + col) % 2);
      return squareColors.every((color) => color === squareColors[0]);
    }
    return false;
  }
}

export function squareToCoords(square) {
  return squareCoords(square);
}

export function coordsToSquare(row, col) {
  if (row < 0 || row > 7 || col < 0 || col > 7) throw new Error("Board coordinates are out of range");
  return squareName(row, col);
}
