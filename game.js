// Barrage: Ultimate Rivalry - Core Game Logic Engine

// Card suits and symbols
const SUITS = {
    Hearts: { symbol: '♥', colorClass: 'card-red' },
    Diamonds: { symbol: '♦', colorClass: 'card-red' },
    Clubs: { symbol: '♣', colorClass: 'card-white' },
    Spades: { symbol: '♠', colorClass: 'card-white' }
};

const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

// Generate a full standard 54-card deck
function generateDeck() {
    const deck = [];
    
    // Standard 52 cards
    for (const suit of Object.keys(SUITS)) {
        for (const rank of RANKS) {
            let value = parseInt(rank);
            if (isNaN(value)) {
                if (rank === 'J') value = 11;
                else if (rank === 'Q') value = 12;
                else if (rank === 'K') value = 13;
                else if (rank === 'A') value = 14;
            }
            
            deck.push({
                id: `${suit[0]}-${rank}`,
                suit: suit,
                rank: rank,
                value: value,
                isWild: rank === 'A',
                isJoker: false
            });
        }
    }
    
    // 2 Jokers
    deck.push({
        id: 'Joker-1',
        suit: null,
        rank: 'Joker',
        value: 0,
        isWild: false,
        isJoker: true
    });
    deck.push({
        id: 'Joker-2',
        suit: null,
        rank: 'Joker',
        value: 0,
        isWild: false,
        isJoker: true
    });
    
    return deck;
}

// Shuffle helper (Fisher-Yates)
function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

// ----------------------------------------------------
// COMBO EVALUATOR (WITH WILD ACE RESOLUTION)
// ----------------------------------------------------

/**
 * Evaluates a set of base cards (excluding Jacks) for valid attack/heal/joker structures.
 * @param {Array} cards - The selected cards to evaluate (1 to 3 cards).
 * @returns {Object} Evaluation details.
 */
function evaluateCards(cards) {
    if (!cards || cards.length === 0) return { valid: false, reason: 'No cards selected' };
    if (cards.length > 3) return { valid: false, reason: 'Too many cards (max 3 for combos)' };
    
    const aces = cards.filter(c => c.rank === 'A');
    const nonAces = cards.filter(c => c.rank !== 'A');
    const hasJoker = cards.some(c => c.rank === 'Joker');
    
    // --- 1 CARD STRUCTURES ---
    if (cards.length === 1) {
        const card = cards[0];
        if (card.rank === 'Joker') {
            return {
                valid: true,
                type: 'Joker',
                damage: 0,
                description: 'Joker: Opponent discards hand & draws 5 cards',
                isUltimate: true
            };
        }
        if (card.rank === 'Q') {
            return {
                valid: true,
                type: 'Queen Heal',
                damage: 0,
                heal: 5,
                description: 'Queen: Heal 5 HP',
                isUltimate: true
            };
        }
        if (card.rank === 'K') {
            return {
                valid: true,
                type: 'King Attack',
                damage: 10,
                description: 'King: Deals 10 damage & forces opponent discard',
                isUltimate: true
            };
        }
        if (card.value >= 2 && card.value <= 10) {
            return {
                valid: true,
                type: 'Strike',
                damage: card.value,
                description: `Strike: Deals ${card.value} damage`
            };
        }
        if (card.rank === 'A') {
            return { valid: false, reason: 'Ace cannot be played alone as an attack' };
        }
        if (card.rank === 'J') {
            return { valid: false, reason: 'Jack must accompany an attack' };
        }
    }
    
    // --- 2 CARD STRUCTURES ---
    if (cards.length === 2) {
        // Special case: Double Queen Heal
        if (cards.every(c => c.rank === 'Q')) {
            return {
                valid: true,
                type: 'Double Queen Heal',
                damage: 0,
                heal: 15,
                description: 'Pair of Queens: Heal 15 HP',
                isUltimate: true
            };
        }
        
        // Double Jacks is not an attack on its own (it modifies).
        // Let's check for Pair combo (must be number cards + Aces)
        if (hasJoker || cards.some(c => ['J', 'Q', 'K'].includes(c.rank))) {
            return { valid: false, reason: 'Invalid pair: face cards and Jokers cannot form standard combos' };
        }
        
        // Check for Pair: same rank (Ace wild)
        // 2 Aces alone as a pair: not allowed as Ace cannot be played alone
        if (aces.length === 2) {
            return { valid: false, reason: 'Aces cannot form a combo alone' };
        }
        
        if (aces.length === 1 && nonAces.length === 1) {
            const rankVal = nonAces[0].value;
            if (rankVal >= 2 && rankVal <= 10) {
                return {
                    valid: true,
                    type: 'Pair',
                    damage: rankVal * 2 + 3,
                    description: `Pair of ${nonAces[0].rank}s (+3 Combo Bonus) (Ace wild)`,
                    baseRank: nonAces[0].rank,
                    wildAssignments: [{ id: aces[0].id, rank: nonAces[0].rank, value: rankVal, suit: nonAces[0].suit }]
                };
            }
        }
        
        if (aces.length === 0 && nonAces.length === 2) {
            if (nonAces[0].rank === nonAces[1].rank && nonAces[0].value >= 2 && nonAces[0].value <= 10) {
                const rankVal = nonAces[0].value;
                return {
                    valid: true,
                    type: 'Pair',
                    damage: rankVal * 2 + 3,
                    description: `Pair of ${nonAces[0].rank}s (+3 Combo Bonus)`,
                    baseRank: nonAces[0].rank
                };
            }
        }
        
        return { valid: false, reason: 'Invalid 2-card combo' };
    }
    
    // --- 3 CARD STRUCTURES ---
    if (cards.length === 3) {
        if (hasJoker || cards.some(c => ['J', 'Q', 'K'].includes(c.rank))) {
            return { valid: false, reason: 'Standard combos can only contain number cards (2-10) and Aces' };
        }
        
        if (aces.length === 3) {
            return { valid: false, reason: 'Aces cannot form a combo alone' };
        }
        
        // We will test for each combo type. We want to return the one that is valid AND maximizes damage.
        // Let's collect all valid interpretations and sort by damage, then specific strength.
        const candidates = [];
        
        // 1. Evaluate 3-of-a-Kind
        const kindEval = checkThreeOfAKind(cards, aces, nonAces);
        if (kindEval.valid) candidates.push(kindEval);
        
        // 2. Evaluate 3-card Straight Flush
        const sfEval = checkStraightFlush(cards, aces, nonAces);
        if (sfEval.valid) candidates.push(sfEval);
        
        // 3. Evaluate 3-card Run (Straight)
        const runEval = checkRun(cards, aces, nonAces);
        if (runEval.valid) candidates.push(runEval);
        
        // 4. Evaluate 3-card Flush
        const flushEval = checkFlush(cards, aces, nonAces);
        if (flushEval.valid) candidates.push(flushEval);
        
        if (candidates.length > 0) {
            // Sort candidates by damage descending, then by structural hierarchy:
            // Straight Flush > 3-of-a-Kind > Run > Flush
            const hierarchy = { 'Straight Flush': 4, '3-of-a-Kind': 3, 'Run': 2, 'Flush': 1 };
            candidates.sort((a, b) => {
                if (b.damage !== a.damage) return b.damage - a.damage;
                return hierarchy[b.type] - hierarchy[a.type];
            });
            return candidates[0];
        }
        
        return { valid: false, reason: 'Invalid 3-card combination' };
    }
    
    return { valid: false, reason: 'Invalid card selection' };
}

// Combo sub-checkers

function checkThreeOfAKind(cards, aces, nonAces) {
    // Ranks must be identical.
    if (aces.length === 0) {
        if (nonAces[0].rank === nonAces[1].rank && nonAces[1].rank === nonAces[2].rank) {
            const rankVal = nonAces[0].value;
            if (rankVal >= 2 && rankVal <= 10) {
                return {
                    valid: true,
                    type: '3-of-a-Kind',
                    damage: rankVal * 3 + 4,
                    description: `3-of-a-Kind of ${nonAces[0].rank}s (+4 Combo Bonus)`,
                    baseRank: nonAces[0].rank
                };
            }
        }
    } else if (aces.length === 1) {
        if (nonAces[0].rank === nonAces[1].rank) {
            const rankVal = nonAces[0].value;
            if (rankVal >= 2 && rankVal <= 10) {
                return {
                    valid: true,
                    type: '3-of-a-Kind',
                    damage: rankVal * 3 + 4,
                    description: `3-of-a-Kind of ${nonAces[0].rank}s (+4 Combo Bonus) (Ace wild)`,
                    baseRank: nonAces[0].rank,
                    wildAssignments: [{ id: aces[0].id, rank: nonAces[0].rank, value: rankVal, suit: null }]
                };
            }
        }
    } else if (aces.length === 2) {
        // Only one non-Ace card
        const rankVal = nonAces[0].value;
        if (rankVal >= 2 && rankVal <= 10) {
            return {
                valid: true,
                type: '3-of-a-Kind',
                damage: rankVal * 3 + 4,
                description: `3-of-a-Kind of ${nonAces[0].rank}s (+4 Combo Bonus) (2 Aces wild)`,
                baseRank: nonAces[0].rank,
                wildAssignments: [
                    { id: aces[0].id, rank: nonAces[0].rank, value: rankVal, suit: null },
                    { id: aces[1].id, rank: nonAces[0].rank, value: rankVal, suit: null }
                ]
            };
        }
    }
    return { valid: false };
}

function checkRun(cards, aces, nonAces) {
    // 3 cards of consecutive ranks in range 2-10.
    const aceCount = aces.length;
    
    if (aceCount === 0) {
        const sorted = [...nonAces].sort((a, b) => a.value - b.value);
        if (sorted[1].value === sorted[0].value + 1 && sorted[2].value === sorted[1].value + 1) {
            if (sorted[0].value >= 2 && sorted[2].value <= 10) {
                return {
                    valid: true,
                    type: 'Run',
                    damage: sorted[0].value + sorted[1].value + sorted[2].value + 4,
                    description: `Run: ${sorted[0].rank}-${sorted[1].rank}-${sorted[2].rank} (+4 Combo Bonus)`,
                    baseRanks: sorted.map(c => c.rank)
                };
            }
        }
    } else if (aceCount === 1) {
        const sorted = [...nonAces].sort((a, b) => a.value - b.value);
        const X = sorted[0].value;
        const Y = sorted[1].value;
        
        // Ensure values are within 2-10
        if (X < 2 || Y > 10 || X === Y) return { valid: false };
        
        // Case A: Consecutive (e.g. 5, 6)
        if (Y === X + 1) {
            // Ace can be X-1 (if X-1 >= 2) or Y+1 (if Y+1 <= 10).
            // To maximize damage, prefer Y+1.
            if (Y + 1 <= 10) {
                const aceValue = Y + 1;
                const aceRank = String(aceValue);
                return {
                    valid: true,
                    type: 'Run',
                    damage: X + Y + aceValue + 4,
                    description: `Run: ${X}-${Y}-${aceRank} (+4 Combo Bonus) (Ace wild)`,
                    wildAssignments: [{ id: aces[0].id, rank: aceRank, value: aceValue, suit: null }]
                };
            } else if (X - 1 >= 2) {
                const aceValue = X - 1;
                const aceRank = String(aceValue);
                return {
                    valid: true,
                    type: 'Run',
                    damage: aceValue + X + Y + 4,
                    description: `Run: ${aceRank}-${X}-${Y} (+4 Combo Bonus) (Ace wild)`,
                    wildAssignments: [{ id: aces[0].id, rank: aceRank, value: aceValue, suit: null }]
                };
            }
        }
        // Case B: Separated by 1 (e.g. 5, 7)
        else if (Y === X + 2) {
            const aceValue = X + 1;
            const aceRank = String(aceValue);
            return {
                valid: true,
                type: 'Run',
                damage: X + aceValue + Y + 4,
                description: `Run: ${X}-${aceRank}-${Y} (+4 Combo Bonus) (Ace wild)`,
                wildAssignments: [{ id: aces[0].id, rank: aceRank, value: aceValue, suit: null }]
            };
        }
    } else if (aceCount === 2) {
        const X = nonAces[0].value;
        if (X < 2 || X > 10) return { valid: false };
        
        let runValues;
        if (X <= 8) {
            runValues = [X, X + 1, X + 2];
        } else if (X === 9) {
            runValues = [8, 9, 10];
        } else { // X === 10
            runValues = [8, 9, 10];
        }
        
        // Map wild assignments
        const wildVals = runValues.filter(val => val !== X);
        const wildAssignments = [
            { id: aces[0].id, rank: String(wildVals[0]), value: wildVals[0], suit: null },
            { id: aces[1].id, rank: String(wildVals[1]), value: wildVals[1], suit: null }
        ];
        
        return {
            valid: true,
            type: 'Run',
            damage: runValues[0] + runValues[1] + runValues[2] + 4,
            description: `Run: ${runValues[0]}-${runValues[1]}-${runValues[2]} (+4 Combo Bonus) (2 Aces wild)`,
            wildAssignments: wildAssignments
        };
    }
    
    return { valid: false };
}

function checkFlush(cards, aces, nonAces) {
    // 3 cards of the same suit.
    const aceCount = aces.length;
    
    if (aceCount === 0) {
        const suit = nonAces[0].suit;
        if (nonAces.every(c => c.suit === suit)) {
            // Verify ranks are valid number cards (2-10)
            if (nonAces.every(c => c.value >= 2 && c.value <= 10)) {
                return {
                    valid: true,
                    type: 'Flush',
                    damage: nonAces[0].value + nonAces[1].value + nonAces[2].value + 4,
                    description: `Flush of ${suit} (+4 Combo Bonus)`,
                    suit: suit
                };
            }
        }
    } else if (aceCount === 1) {
        const suit = nonAces[0].suit;
        if (nonAces[1].suit === suit) {
            if (nonAces.every(c => c.value >= 2 && c.value <= 10)) {
                const takenRanks = nonAces.map(c => c.value);
                let aceVal = 10;
                while (takenRanks.includes(aceVal) && aceVal > 2) {
                    aceVal--;
                }
                
                const aceSuitPenalty = (aces[0].suit !== suit);
                const aceValForDmg = aceSuitPenalty ? 1 : aceVal;
                
                return {
                    valid: true,
                    type: 'Flush',
                    damage: nonAces[0].value + nonAces[1].value + aceValForDmg + 4,
                    description: `Flush of ${suit} (+4 Combo Bonus)${aceSuitPenalty ? ` (Ace off-suit: 1 Dmg)` : ''} (Ace wild)`,
                    suit: suit,
                    wildAssignments: [{ id: aces[0].id, rank: String(aceVal), value: aceVal, suit: suit }]
                };
            }
        }
    } else if (aceCount === 2) {
        const suit = nonAces[0].suit;
        const X = nonAces[0].value;
        
        if (X >= 2 && X <= 10) {
            let availVals = [10, 9, 8, 7, 6, 5, 4, 3, 2].filter(v => v !== X);
            const val1 = availVals[0];
            const val2 = availVals[1];
            
            const ace1SuitPenalty = (aces[0].suit !== suit);
            const ace2SuitPenalty = (aces[1].suit !== suit);
            const ace1ValForDmg = ace1SuitPenalty ? 1 : val1;
            const ace2ValForDmg = ace2SuitPenalty ? 1 : val2;
            
            return {
                valid: true,
                type: 'Flush',
                damage: X + ace1ValForDmg + ace2ValForDmg + 4,
                description: `Flush of ${suit} (+4 Combo Bonus)${ace1SuitPenalty || ace2SuitPenalty ? ` (Ace off-suit penalty applied)` : ''} (2 Aces wild)`,
                suit: suit,
                wildAssignments: [
                    { id: aces[0].id, rank: String(val1), value: val1, suit: suit },
                    { id: aces[1].id, rank: String(val2), value: val2, suit: suit }
                ]
            };
        }
    }
    
    return { valid: false };
}

function checkStraightFlush(cards, aces, nonAces) {
    // Must be same suit AND consecutive ranks.
    const aceCount = aces.length;
    
    if (aceCount === 0) {
        const suit = nonAces[0].suit;
        if (nonAces.every(c => c.suit === suit)) {
            const sorted = [...nonAces].sort((a, b) => a.value - b.value);
            if (sorted[1].value === sorted[0].value + 1 && sorted[2].value === sorted[1].value + 1) {
                if (sorted[0].value >= 2 && sorted[2].value <= 10) {
                    return {
                        valid: true,
                        type: 'Straight Flush',
                        damage: sorted[0].value + sorted[1].value + sorted[2].value + 5,
                        description: `Straight Flush of ${suit}: ${sorted[0].rank}-${sorted[1].rank}-${sorted[2].rank} (+5 Combo Bonus)`,
                        suit: suit
                    };
                }
            }
        }
    } else if (aceCount === 1) {
        const suit = nonAces[0].suit;
        if (nonAces[1].suit === suit) {
            const sorted = [...nonAces].sort((a, b) => a.value - b.value);
            const X = sorted[0].value;
            const Y = sorted[1].value;
            
            if (X >= 2 && Y <= 10 && X !== Y) {
                if (Y === X + 1) {
                    if (Y + 1 <= 10) {
                        const aceVal = Y + 1;
                        const aceSuitPenalty = (aces[0].suit !== suit);
                        const aceValForDmg = aceSuitPenalty ? 1 : aceVal;
                        
                        return {
                            valid: true,
                            type: 'Straight Flush',
                            damage: X + Y + aceValForDmg + 5,
                            description: `Straight Flush of ${suit}: ${X}-${Y}-${aceVal} (+5 Combo Bonus)${aceSuitPenalty ? ` (Ace off-suit: 1 Dmg)` : ''} (Ace wild)`,
                            suit: suit,
                            wildAssignments: [{ id: aces[0].id, rank: String(aceVal), value: aceVal, suit: suit }]
                        };
                    } else if (X - 1 >= 2) {
                        const aceVal = X - 1;
                        const aceSuitPenalty = (aces[0].suit !== suit);
                        const aceValForDmg = aceSuitPenalty ? 1 : aceVal;
                        
                        return {
                            valid: true,
                            type: 'Straight Flush',
                            damage: aceValForDmg + X + Y + 5,
                            description: `Straight Flush of ${suit}: ${aceVal}-${X}-${Y} (+5 Combo Bonus)${aceSuitPenalty ? ` (Ace off-suit: 1 Dmg)` : ''} (Ace wild)`,
                            suit: suit,
                            wildAssignments: [{ id: aces[0].id, rank: String(aceVal), value: aceVal, suit: suit }]
                        };
                    }
                } else if (Y === X + 2) {
                    const aceVal = X + 1;
                    const aceSuitPenalty = (aces[0].suit !== suit);
                    const aceValForDmg = aceSuitPenalty ? 1 : aceVal;
                    
                    return {
                        valid: true,
                        type: 'Straight Flush',
                        damage: X + aceValForDmg + Y + 5,
                        description: `Straight Flush of ${suit}: ${X}-${aceVal}-${Y} (+5 Combo Bonus)${aceSuitPenalty ? ` (Ace off-suit: 1 Dmg)` : ''} (Ace wild)`,
                        suit: suit,
                        wildAssignments: [{ id: aces[0].id, rank: String(aceVal), value: aceVal, suit: suit }]
                    };
                }
            }
        }
    } else if (aceCount === 2) {
        const suit = nonAces[0].suit;
        const X = nonAces[0].value;
        
        if (X >= 2 && X <= 10) {
            let runValues;
            if (X <= 8) {
                runValues = [X, X + 1, X + 2];
            } else if (X === 9) {
                runValues = [8, 9, 10];
            } else { // X === 10
                runValues = [8, 9, 10];
            }
            
            const wildVals = runValues.filter(val => val !== X);
            
            const ace1SuitPenalty = (aces[0].suit !== suit);
            const ace2SuitPenalty = (aces[1].suit !== suit);
            const ace1ValForDmg = ace1SuitPenalty ? 1 : wildVals[0];
            const ace2ValForDmg = ace2SuitPenalty ? 1 : wildVals[1];
            
            return {
                valid: true,
                type: 'Straight Flush',
                damage: runValues[0] + ace1ValForDmg + ace2ValForDmg + 5,
                description: `Straight Flush of ${suit}: ${runValues[0]}-${runValues[1]}-${runValues[2]} (+5 Combo Bonus)${ace1SuitPenalty || ace2SuitPenalty ? ` (Ace off-suit penalty applied)` : ''} (2 Aces wild)`,
                suit: suit,
                wildAssignments: [
                    { id: aces[0].id, rank: String(wildVals[0]), value: wildVals[0], suit: suit },
                    { id: aces[1].id, rank: String(wildVals[1]), value: wildVals[1], suit: suit }
                ]
            };
        }
    }
    
    return { valid: false };
}

// ----------------------------------------------------
// GAME STATE ENGINE
// ----------------------------------------------------

class GameState {
    constructor() {
        this.playerHP = 20;
        this.opponentHP = 20;
        this.playerHand = [];
        this.opponentHand = [];
        
        this.deck = [];
        this.discardPile = [];
        
        // Game Phases: 
        // 1. PLAYER_ACTION
        // 2. OPPONENT_DEFENSE
        // 3. OPPONENT_ACTION
        // 4. PLAYER_DEFENSE
        this.currentPhase = 'PLAYER_ACTION';
        
        // Active Attack State:
        // { type, damage, unParryable, unBlockable, cards: [], jacksCount, wildAssignments: [] }
        this.activeAttack = null;
        
        // Active Defense State:
        // { type: 'Block'|'Parry'|'AceBlock', cards: [], value }
        this.activeDefense = null;
        
        // Logs for Admin Screen
        // Array of { timestamp, message, level: 'info'|'attack'|'damage'|'block'|'heal'|'ai'|'phase' }
        this.logs = [];
        
        // Callback when state changes (to refresh UI)
        this.onStateChange = null;
        this.lastBattle = null;
        this.startingHP = 20;
        this.pendingKingDiscard = null;
        
        this.initGame();
    }
    
    log(message, level = 'info') {
        const timestamp = new Date().toLocaleTimeString();
        this.logs.unshift({ timestamp, message, level });
        console.log(`[${level.toUpperCase()}] ${message}`);
        if (this.onStateChange) this.onStateChange();
    }
    
    initGame(startingHP = 20) {
        this.startingHP = startingHP;
        this.pendingKingDiscard = null;
        this.playerHP = startingHP;
        this.opponentHP = startingHP;
        this.deck = shuffle(generateDeck());
        this.discardPile = [];
        this.playerHand = [];
        this.opponentHand = [];
        this.activeAttack = null;
        this.activeDefense = null;
        this.lastBattle = null;
        this.currentPhase = 'PLAYER_ACTION';
        this.logs = [];
        
        this.log('Initializing a new duel of Barrage: Ultimate Rivalry.', 'info');
        this.log(`Players set to ${startingHP} HP. Shared deck contains 54 cards. Shuffling...`, 'info');
        
        // Deal 3 cards each
        for (let i = 0; i < 3; i++) {
            this.drawCard('player', false);
            this.drawCard('opponent', false);
        }
        
        this.log('Dealt starting hands of 3 cards to Player and Rival.', 'info');
        this.log('--- Player Action Phase ---', 'phase');
        
        if (this.onStateChange) this.onStateChange();
    }
    
    drawCard(target, verbose = true) {
        if (this.deck.length === 0) {
            if (this.discardPile.length > 0) {
                this.log('Draw pile is empty! Reshuffling discard pile to form a new draw pile.', 'info');
                this.deck = shuffle([...this.discardPile]);
                this.discardPile = [];
                if (this.onStateChange) this.onStateChange();
            } else {
                this.log('No cards remaining in draw pile or discard pile!', 'info');
                this.checkGameEndCondition();
                return null;
            }
        }
        
        const card = this.deck.pop();
        if (card && card.isJoker) {
            card.rank = 'Joker';
            card.suit = null;
            card.value = 0;
        }
        
        if (target === 'player') {
            this.playerHand.push(card);
            if (verbose) this.log(`Player draws: ${this.getCardText(card)}`, 'info');
        } else {
            this.opponentHand.push(card);
            if (verbose) this.log(`Rival draws a card (Hand size: ${this.opponentHand.length})`, 'info');
        }
        
        if (this.onStateChange) this.onStateChange();
        return card;
    }
    
    getCardText(card) {
        if (!card) return 'None';
        if (card.isJoker) return '★ Joker';
        const suitSym = SUITS[card.suit] ? SUITS[card.suit].symbol : '';
        return `${card.rank}${suitSym}`;
    }
    
    // ----------------------------------------------------
    // PLAYER ACTIONS
    // ----------------------------------------------------
    
    playerPlayAttack(baseCards, jackCards) {
        if (this.currentPhase !== 'PLAYER_ACTION') return { success: false, error: 'Not Player Action Phase' };
        
        const evalResult = evaluateCards(baseCards);
        if (!evalResult.valid) {
            return { success: false, error: evalResult.reason };
        }
        
        // Remove played cards from player's hand
        this.playerHand = this.playerHand.filter(c => !baseCards.includes(c) && !jackCards.includes(c));
        
        // Process Jack modifiers
        const unParryable = jackCards.length >= 1;
        const unBlockable = jackCards.length >= 2;
        
        this.activeAttack = {
            attacker: 'player',
            type: evalResult.type,
            damage: evalResult.damage,
            heal: evalResult.heal || 0,
            description: evalResult.description,
            cards: baseCards,
            jacksCount: jackCards.length,
            jackCards: jackCards,
            unParryable: unParryable,
            unBlockable: unBlockable,
            wildAssignments: evalResult.wildAssignments || []
        };
        
        this.log(`Player plays ${evalResult.description}${jackCards.length > 0 ? ` + ${jackCards.length} Jack(s)` : ''}`, 'attack');
        if (unParryable) this.log('Attack is UN-PARRYABLE!', 'warning');
        if (unBlockable) this.log('Attack is UN-BLOCKABLE!', 'warning');
        
        // Immediate actions (Heal, Joker) do not go to opponent defense phase
        if (evalResult.type.includes('Heal')) {
            this.playerHP = Math.min(this.startingHP, this.playerHP + evalResult.heal);
            this.log(`Player heals for ${evalResult.heal} HP! Current HP: ${this.playerHP}`, 'heal');
            
            this.lastBattle = {
                attack: {
                    attacker: 'player',
                    type: evalResult.type,
                    damage: 0,
                    heal: evalResult.heal,
                    description: evalResult.description,
                    cards: [...baseCards]
                },
                defense: { defender: 'opponent', type: 'Heal Received', cards: [], value: 0 }
            };
            
            // Discard them
            this.discardPile.push(...baseCards, ...jackCards);
            this.activeAttack = null;
            
            this.transitionToPhase('OPPONENT_ACTION');
        } else if (evalResult.type === 'Joker') {
            this.log(`Joker triggered! Rival discards their hand (${this.opponentHand.length} cards)`, 'attack');
            this.discardPile.push(...this.opponentHand);
            this.opponentHand = [];
            
            this.log('Rival draws 3 new cards.', 'info');
            for (let i = 0; i < 3; i++) {
                this.drawCard('opponent', false);
            }
            
            this.lastBattle = {
                attack: {
                    attacker: 'player',
                    type: 'Joker',
                    damage: 0,
                    description: evalResult.description,
                    cards: [...baseCards]
                },
                defense: { defender: 'opponent', type: 'Hand Discarded', cards: [], value: 0 }
            };
            
            this.discardPile.push(...baseCards, ...jackCards);
            this.activeAttack = null;
            
            this.transitionToPhase('OPPONENT_ACTION');
        } else {
            // It's a damage-dealing attack (Strike, Combo, King)
            this.transitionToPhase('OPPONENT_DEFENSE');
            if (!window.multiplayerMode) {
                setTimeout(() => this.executeAIDefense(), 1000);
            }
        }
        
        if (this.onStateChange) this.onStateChange();
        return { success: true };
    }
    
    playerSelectKingDiscard(cardIndex) {
        if (this.currentPhase !== 'OPPONENT_DEFENSE' || this.pendingKingDiscard !== 'opponent') return { success: false, error: 'Not pending King discard' };
        if (cardIndex < 0 || cardIndex >= this.opponentHand.length) return { success: false, error: 'Invalid card index' };
        
        const discarded = this.opponentHand.splice(cardIndex, 1)[0];
        this.discardPile.push(discarded);
        this.log(`Player discards Rival's card: ${this.getCardText(discarded)} using King!`, 'attack');
        
        this.pendingKingDiscard = null;
        this.kingDiscardResolved = true;
        
        // Resume AI Defense execution to block/tank the 10 damage
        if (!window.multiplayerMode) {
            setTimeout(() => this.executeAIDefense(), 1000);
        }
        
        if (this.onStateChange) this.onStateChange();
        return { success: true };
    }

    opponentSelectKingDiscard(cardIndex) {
        if (this.currentPhase !== 'PLAYER_DEFENSE' || this.pendingKingDiscard !== 'player') return { success: false, error: 'Not pending King discard' };
        if (cardIndex < 0 || cardIndex >= this.playerHand.length) return { success: false, error: 'Invalid card index' };
        
        const discarded = this.playerHand.splice(cardIndex, 1)[0];
        this.discardPile.push(discarded);
        this.log(`Rival discards your card: ${this.getCardText(discarded)} using King!`, 'attack');
        
        this.pendingKingDiscard = null;
        this.kingDiscardResolved = true;
        
        if (this.onStateChange) this.onStateChange();
        return { success: true };
    }
    
    playerCharge() {
        if (this.currentPhase !== 'PLAYER_ACTION') return { success: false, error: 'Not Player Action Phase' };
        
        this.lastBattle = {
            attack: {
                attacker: 'player',
                type: 'Charge',
                damage: 0,
                description: 'Player charges (draws 1 card)',
                cards: []
            },
            defense: { defender: 'opponent', type: 'Draw Pile', cards: [], value: 0 }
        };
        
        // Draw 1 card
        this.drawCard('player');
        
        this.log('Player charges to draw 1 card. Turn ends.', 'info');
        this.transitionToPhase('OPPONENT_ACTION');
        
        // Trigger AI Action
        setTimeout(() => this.executeAIAction(), 1000);
        
        if (this.onStateChange) this.onStateChange();
        return { success: true };
    }
    
    playerPlayDefense(defenseType, selectedCards) {
        if (this.currentPhase !== 'PLAYER_DEFENSE') return { success: false, error: 'Not Player Defense Phase' };
        if (!this.activeAttack) return { success: false, error: 'No incoming attack to defend' };
        
        const attack = this.activeAttack;
        
        if (attack.type === 'King Attack' && !this.kingDiscardResolved) {
            if (defenseType !== 'Ace') {
                return { success: false, error: 'You must block the King with an Ace, or accept the discard first!' };
            }
        }
        
        if (defenseType === 'Tank') {
            this.activeDefense = { defender: 'player', type: 'Tank', cards: [], value: 0 };
            this.log(`Player chooses to tank the attack! Taking ${attack.damage} damage.`, 'damage');
            this.resolveDamage('player', attack.damage);
            this.cleanupBattle();
            this.transitionToPhase('PLAYER_ACTION');
            return { success: true };
        }
        
        if (defenseType === 'Ace') {
            if (attack.unSidestepable) {
                return { success: false, error: 'This attack is UN-SIDESTEPABLE! You cannot play an Ace to Sidestep.' };
            }
            if (selectedCards.length !== 1 || selectedCards[0].rank !== 'A') {
                return { success: false, error: 'Must select exactly 1 Ace to Sidestep' };
            }
            
            this.activeDefense = { defender: 'player', type: 'Ace', cards: [selectedCards[0]], value: 'Ace' };
            this.playerHand = this.playerHand.filter(c => c !== selectedCards[0]);
            this.discardPile.push(selectedCards[0]);
            
            this.log(`Player plays Ace to Sidestep! Entire attack blocked. 0 damage taken.`, 'block');
            this.cleanupBattle();
            this.transitionToPhase('PLAYER_ACTION');
            return { success: true };
        }
        
        if (defenseType === 'Dodge') {
            if (attack.unDodgeable) {
                return { success: false, error: 'This attack is UN-DODGEABLE! You cannot play a Jack to Dodge.' };
            }
            if (selectedCards.length !== 1 || selectedCards[0].rank !== 'J') {
                return { success: false, error: 'Must select exactly 1 Jack to Dodge' };
            }
            
            const blocked = Math.floor(attack.damage / 2);
            const netDmg = Math.ceil(attack.damage / 2); // Rounding for attacker
            
            this.activeDefense = { defender: 'player', type: 'Dodge', cards: [selectedCards[0]], value: blocked };
            this.playerHand = this.playerHand.filter(c => c !== selectedCards[0]);
            this.discardPile.push(selectedCards[0]);
            
            this.log(`Player plays Jack to Dodge! Blocks ${blocked} damage (half of ${attack.damage}).`, 'block');
            this.log(`Net damage taken: ${netDmg}`, 'damage');
            this.resolveDamage('player', netDmg);
            this.cleanupBattle();
            this.transitionToPhase('PLAYER_ACTION');
            return { success: true };
        }
        
        if (defenseType === 'QuickHeal') {
            if (selectedCards.length !== 1 || selectedCards[0].rank !== 'Q') {
                return { success: false, error: 'Must select exactly 1 Queen for Quick Heal' };
            }
            
            this.activeDefense = { defender: 'player', type: 'QuickHeal', cards: [selectedCards[0]], value: 3 };
            this.playerHand = this.playerHand.filter(c => c !== selectedCards[0]);
            this.discardPile.push(selectedCards[0]);
            
            this.playerHP = Math.min(this.startingHP, this.playerHP + 3);
            this.log(`Player plays Queen Quick Heal! Instantly heals 3 HP. Current HP: ${this.playerHP}`, 'heal');
            
            this.log(`Player takes ${attack.damage} damage.`, 'damage');
            this.resolveDamage('player', attack.damage);
            this.cleanupBattle();
            this.transitionToPhase('PLAYER_ACTION');
            return { success: true };
        }
        
        if (defenseType === 'Block') {
            if (attack.unBlockable) {
                return { success: false, error: 'This attack is UN-BLOCKABLE! You cannot play a standard block.' };
            }
            
            const invalidCards = selectedCards.filter(c => !(['2','3','4','5','6','7','8','9','10'].includes(c.rank)));
            if (invalidCards.length > 0) {
                return { success: false, error: 'Standard blocks can only use number cards (2-10).' };
            }
            
            const blockVal = selectedCards.reduce((sum, c) => sum + c.value, 0);
            this.activeDefense = { defender: 'player', type: 'Block', cards: [...selectedCards], value: blockVal };
            const netDmg = Math.max(0, attack.damage - blockVal);
            
            this.playerHand = this.playerHand.filter(c => !selectedCards.includes(c));
            this.discardPile.push(...selectedCards);
            
            this.log(`Player blocks with: ${selectedCards.map(c => this.getCardText(c)).join(', ')} (Total Block: ${blockVal})`, 'block');
            this.log(`Net damage taken: ${netDmg} (${attack.damage} - ${blockVal})`, 'damage');
            
            this.resolveDamage('player', netDmg);
            this.cleanupBattle();
            this.transitionToPhase('PLAYER_ACTION');
            return { success: true };
        }
        
        if (defenseType === 'Parry') {
            if (attack.unParryable) {
                return { success: false, error: 'This attack is UN-PARRYABLE! You cannot parry.' };
            }
            
            const defEval = evaluateCards(selectedCards);
            if (!defEval.valid) {
                return { success: false, error: `Invalid parry setup: ${defEval.reason}` };
            }
            
            let structuralMatch = false;
            if (attack.type === 'Strike' && defEval.type === 'Strike') {
                structuralMatch = true;
            } else if (attack.type === 'King Attack' && defEval.type === 'Strike') {
                structuralMatch = true;
            } else if (attack.type === defEval.type) {
                structuralMatch = true;
            }
            
            if (!structuralMatch) {
                return { success: false, error: `Structural mismatch! Attack was a ${attack.type}, but you tried to defend with a ${defEval.type}.` };
            }
            
            if (defEval.damage <= attack.damage) {
                return { success: false, error: `Parry value (${defEval.damage}) must be strictly HIGHER than Attack value (${attack.damage}).` };
            }
            
            this.activeDefense = { defender: 'player', type: 'Parry', cards: [...selectedCards], value: defEval.damage };
            this.playerHand = this.playerHand.filter(c => !selectedCards.includes(c));
            this.discardPile.push(...selectedCards);
            
            const recoil = defEval.damage - attack.damage;
            this.log(`Player PARRYS successfully with ${defEval.description}!`, 'block');
            this.log(`Player takes 0 damage. Rival takes ${recoil} recoil damage (${defEval.damage} - ${attack.damage})!`, 'damage');
            
            this.resolveDamage('opponent', recoil);
            this.cleanupBattle();
            this.transitionToPhase('PLAYER_ACTION');
            return { success: true };
        }
        
        return { success: false, error: 'Unknown defense type' };
    }
    
    playerAcceptKingDiscard() {
        if (this.currentPhase !== 'PLAYER_DEFENSE') return { success: false, error: 'Not Player Defense Phase' };
        if (!this.activeAttack || this.activeAttack.type !== 'King Attack') return { success: false, error: 'No active King attack' };
        if (this.kingDiscardResolved) return { success: false, error: 'King discard already resolved' };
        
        // Opponent discards a random card from player hand
        if (this.playerHand.length > 0) {
            const idx = Math.floor(Math.random() * this.playerHand.length);
            const discarded = this.playerHand.splice(idx, 1)[0];
            this.discardPile.push(discarded);
            this.log(`Rival discards your card: ${this.getCardText(discarded)} using King!`, 'attack');
        } else {
            this.log('Rival plays King, but Player has no cards in hand to discard.', 'info');
        }
        
        this.kingDiscardResolved = true;
        
        if (this.onStateChange) this.onStateChange();
        return { success: true };
    }
    
    serialize() {
        return {
            startingHP: this.startingHP,
            playerHP: this.playerHP,
            opponentHP: this.opponentHP,
            deck: this.deck,
            discardPile: this.discardPile,
            playerHand: this.playerHand,
            opponentHand: this.opponentHand,
            activeAttack: this.activeAttack,
            activeDefense: this.activeDefense,
            lastBattle: this.lastBattle,
            currentPhase: this.currentPhase,
            logs: this.logs,
            kingDiscardResolved: this.kingDiscardResolved,
            pendingKingDiscard: this.pendingKingDiscard
        };
    }
    
    deserialize(data) {
        this.startingHP = data.startingHP;
        this.playerHP = data.playerHP;
        this.opponentHP = data.opponentHP;
        this.deck = data.deck;
        this.discardPile = data.discardPile;
        this.playerHand = data.playerHand;
        this.opponentHand = data.opponentHand;
        this.activeAttack = data.activeAttack;
        this.activeDefense = data.activeDefense;
        this.lastBattle = data.lastBattle;
        this.currentPhase = data.currentPhase;
        this.logs = data.logs;
        this.kingDiscardResolved = data.kingDiscardResolved;
        this.pendingKingDiscard = data.pendingKingDiscard;
    }

    opponentPlayAttack(baseCards, jackCards) {
        if (this.currentPhase !== 'OPPONENT_ACTION') return { success: false, error: 'Not Opponent Action Phase' };
        
        const selected = this.opponentHand.filter(c => baseCards.some(sc => sc.id === c.id));
        const jacks = this.opponentHand.filter(c => jackCards.some(sc => sc.id === c.id));
        
        const evalResult = evaluateCards(selected);
        if (!evalResult.valid) {
            return { success: false, error: evalResult.reason };
        }
        
        this.opponentHand = this.opponentHand.filter(c => !selected.includes(c) && !jacks.includes(c));
        
        const unParryable = jacks.length >= 1;
        const unBlockable = jacks.length >= 2;
        const unDodgeable = jacks.length >= 2;
        const unSidestepable = jacks.length >= 2;
        
        this.activeAttack = {
            attacker: 'opponent',
            type: evalResult.type,
            damage: evalResult.damage,
            heal: evalResult.heal || 0,
            description: evalResult.description,
            cards: selected,
            jacksCount: jacks.length,
            jackCards: jacks,
            unParryable: unParryable,
            unBlockable: unBlockable,
            unDodgeable: unDodgeable,
            unSidestepable: unSidestepable,
            wildAssignments: evalResult.wildAssignments || []
        };
        
        this.log(`Rival plays ${evalResult.description}${jacks.length > 0 ? ` + ${jacks.length} Jack(s)` : ''}`, 'attack');
        if (unParryable) this.log('Attack is UN-PARRYABLE!', 'warning');
        if (unBlockable) this.log('Attack is UN-BLOCKABLE, UN-DODGEABLE, and UN-SIDESTEPABLE!', 'warning');
        
        if (evalResult.type.includes('Heal')) {
            this.opponentHP = Math.min(this.startingHP, this.opponentHP + evalResult.heal);
            this.log(`Rival heals for ${evalResult.heal} HP! Current HP: ${this.opponentHP}`, 'heal');
            
            this.lastBattle = {
                attack: {
                    attacker: 'opponent',
                    type: evalResult.type,
                    damage: 0,
                    heal: evalResult.heal,
                    description: evalResult.description,
                    cards: [...selected]
                },
                defense: { defender: 'player', type: 'Heal Received', cards: [], value: 0 }
            };
            
            this.discardPile.push(...selected, ...jacks);
            this.activeAttack = null;
            
            this.transitionToPhase('PLAYER_ACTION');
        } else if (evalResult.type === 'Joker') {
            this.log(`Joker triggered! Player discards entire hand (${this.playerHand.length} cards)`, 'attack');
            this.discardPile.push(...this.playerHand);
            this.playerHand = [];
            
            this.log('Player draws 3 new cards.', 'info');
            for (let i = 0; i < 3; i++) {
                this.drawCard('player', false);
            }
            
            this.lastBattle = {
                attack: {
                    attacker: 'opponent',
                    type: 'Joker',
                    damage: 0,
                    description: evalResult.description,
                    cards: [...selected]
                },
                defense: { defender: 'player', type: 'Hand Discarded', cards: [], value: 0 }
            };
            
            this.discardPile.push(...selected, ...jacks);
            this.activeAttack = null;
            
            this.transitionToPhase('PLAYER_ACTION');
        } else {
            this.transitionToPhase('PLAYER_DEFENSE');
        }
        
        if (this.onStateChange) this.onStateChange();
        return { success: true };
    }

    opponentPlayDefense(defenseType, selectedCards) {
        if (this.currentPhase !== 'OPPONENT_DEFENSE') return { success: false, error: 'Not Opponent Defense Phase' };
        if (!this.activeAttack) return { success: false, error: 'No active attack' };
        
        const attack = this.activeAttack;
        const selected = this.opponentHand.filter(c => selectedCards.some(sc => sc.id === c.id));
        
        if (defenseType === 'Tank') {
            this.activeDefense = { defender: 'opponent', type: 'Tank', cards: [], value: 0 };
            this.log(`Rival chooses to tank the attack! Taking ${attack.damage} damage.`, 'damage');
            this.resolveDamage('opponent', attack.damage);
            this.cleanupBattle();
            this.transitionToPhase('OPPONENT_ACTION');
            return { success: true };
        }
        
        if (defenseType === 'Ace') {
            if (attack.unSidestepable) {
                return { success: false, error: 'This attack is UN-SIDESTEPABLE! You cannot play Ace Sidestep.' };
            }
            if (selected.length !== 1 || selected[0].rank !== 'A') {
                return { success: false, error: 'Must select exactly 1 Ace to Sidestep' };
            }
            
            this.activeDefense = { defender: 'opponent', type: 'Ace', cards: [selected[0]], value: 'Ace' };
            this.opponentHand = this.opponentHand.filter(c => c !== selected[0]);
            this.discardPile.push(selected[0]);
            
            this.log(`Rival plays Ace to Sidestep! Entire attack blocked. 0 damage taken.`, 'block');
            this.cleanupBattle();
            this.transitionToPhase('OPPONENT_ACTION');
            return { success: true };
        }
        
        if (defenseType === 'Dodge') {
            if (attack.unDodgeable) {
                return { success: false, error: 'This attack is UN-DODGEABLE! You cannot play Jack Dodge.' };
            }
            if (selected.length !== 1 || selected[0].rank !== 'J') {
                return { success: false, error: 'Must select exactly 1 Jack to Dodge' };
            }
            
            const blocked = Math.floor(attack.damage / 2);
            const netDmg = Math.ceil(attack.damage / 2); // Rounding for attacker
            
            this.activeDefense = { defender: 'opponent', type: 'Dodge', cards: [selected[0]], value: blocked };
            this.opponentHand = this.opponentHand.filter(c => c !== selected[0]);
            this.discardPile.push(selected[0]);
            
            this.log(`Rival plays Jack to Dodge! Blocks ${blocked} damage (half of ${attack.damage}).`, 'block');
            this.log(`Net damage taken: ${netDmg}`, 'damage');
            this.resolveDamage('opponent', netDmg);
            this.cleanupBattle();
            this.transitionToPhase('OPPONENT_ACTION');
            return { success: true };
        }
        
        if (defenseType === 'QuickHeal') {
            if (selected.length !== 1 || selected[0].rank !== 'Q') {
                return { success: false, error: 'Must select exactly 1 Queen for Quick Heal' };
            }
            
            this.activeDefense = { defender: 'opponent', type: 'QuickHeal', cards: [selected[0]], value: 3 };
            this.opponentHand = this.opponentHand.filter(c => c !== selected[0]);
            this.discardPile.push(selected[0]);
            
            this.opponentHP = Math.min(this.startingHP, this.opponentHP + 3);
            this.log(`Rival plays Queen Quick Heal! Instantly heals 3 HP. Current HP: ${this.opponentHP}`, 'heal');
            
            this.log(`Rival takes ${attack.damage} damage.`, 'damage');
            this.resolveDamage('opponent', attack.damage);
            this.cleanupBattle();
            this.transitionToPhase('OPPONENT_ACTION');
            return { success: true };
        }
        
        if (defenseType === 'Block') {
            if (attack.unBlockable) {
                return { success: false, error: 'This attack is UN-BLOCKABLE! You cannot play a standard block.' };
            }
            
            const invalidCards = selected.filter(c => !(['2','3','4','5','6','7','8','9','10'].includes(c.rank)));
            if (invalidCards.length > 0) {
                return { success: false, error: 'Standard blocks can only use number cards (2-10).' };
            }
            
            const blockVal = selected.reduce((sum, c) => sum + c.value, 0);
            this.activeDefense = { defender: 'opponent', type: 'Block', cards: [...selected], value: blockVal };
            const netDmg = Math.max(0, attack.damage - blockVal);
            
            this.opponentHand = this.opponentHand.filter(c => !selected.includes(c));
            this.discardPile.push(...selected);
            
            this.log(`Rival blocks with: ${selected.map(c => this.getCardText(c)).join(', ')} (Total Block: ${blockVal})`, 'block');
            this.log(`Net damage taken: ${netDmg} (${attack.damage} - ${blockVal})`, 'damage');
            
            this.resolveDamage('opponent', netDmg);
            this.cleanupBattle();
            this.transitionToPhase('OPPONENT_ACTION');
            return { success: true };
        }
        
        if (defenseType === 'Parry') {
            if (attack.unParryable) {
                return { success: false, error: 'This attack is UN-PARRYABLE! You cannot parry.' };
            }
            
            const defEval = evaluateCards(selected);
            if (!defEval.valid) {
                return { success: false, error: `Invalid parry setup: ${defEval.reason}` };
            }
            
            let structuralMatch = false;
            if (attack.type === 'Strike' && defEval.type === 'Strike') {
                structuralMatch = true;
            } else if (attack.type === 'King Attack' && defEval.type === 'Strike') {
                structuralMatch = true;
            } else if (attack.type === defEval.type) {
                structuralMatch = true;
            }
            
            if (!structuralMatch) {
                return { success: false, error: `Structural mismatch! Attack was a ${attack.type}, but opponent tried to defend with a ${defEval.type}.` };
            }
            
            if (defEval.damage <= attack.damage) {
                return { success: false, error: `Parry value (${defEval.damage}) must be strictly HIGHER than Attack value (${attack.damage}).` };
            }
            
            this.activeDefense = { defender: 'opponent', type: 'Parry', cards: [...selected], value: defEval.damage };
            this.opponentHand = this.opponentHand.filter(c => !selected.includes(c));
            this.discardPile.push(...selected);
            
            const recoil = defEval.damage - attack.damage;
            this.log(`Rival PARRYS successfully with ${defEval.description}!`, 'block');
            this.log(`Rival takes 0 damage. Player takes ${recoil} recoil damage (${defEval.damage} - ${attack.damage})!`, 'damage');
            
            this.resolveDamage('player', recoil);
            this.cleanupBattle();
            this.transitionToPhase('OPPONENT_ACTION');
            return { success: true };
        }
        
        return { success: false, error: 'Unknown defense type' };
    }

    opponentCharge() {
        if (this.currentPhase !== 'OPPONENT_ACTION') return { success: false, error: 'Not Opponent Action Phase' };
        
        this.lastBattle = {
            attack: {
                attacker: 'opponent',
                type: 'Charge',
                damage: 0,
                description: 'Rival charges (draws 1 card)',
                cards: []
            },
            defense: { defender: 'player', type: 'Draw Pile', cards: [], value: 0 }
        };
        
        this.drawCard('opponent');
        this.log('Rival completed Charge.', 'info');
        this.transitionToPhase('PLAYER_ACTION');
        
        if (this.onStateChange) this.onStateChange();
        return { success: true };
    }

    opponentAcceptKingDiscard() {
        if (this.currentPhase !== 'OPPONENT_DEFENSE') return { success: false, error: 'Not Opponent Defense Phase' };
        if (!this.activeAttack || this.activeAttack.type !== 'King Attack') return { success: false, error: 'No active King attack' };
        if (this.kingDiscardResolved) return { success: false, error: 'King discard already resolved' };
        
        if (this.opponentHand.length > 0) {
            const idx = Math.floor(Math.random() * this.opponentHand.length);
            const discarded = this.opponentHand.splice(idx, 1)[0];
            this.discardPile.push(discarded);
            this.log(`Player discards Rival's card: ${this.getCardText(discarded)} using King!`, 'attack');
        } else {
            this.log('Player plays King, but Rival has no cards in hand to discard.', 'info');
        }
        
        this.kingDiscardResolved = true;
        if (this.onStateChange) this.onStateChange();
        return { success: true };
    }
    
    // ----------------------------------------------------
    // PHASE MANAGEMENT
    // ----------------------------------------------------
    
    transitionToPhase(nextPhase) {
        this.currentPhase = nextPhase;
        this.log(`--- Transition to Phase: ${nextPhase} ---`, 'phase');
        
        if (nextPhase === 'OPPONENT_DEFENSE' || nextPhase === 'PLAYER_DEFENSE') {
            this.kingDiscardResolved = false;
        }
        
        // Auto-run AI if it's the AI's action phase and not in multiplayer mode
        if (nextPhase === 'OPPONENT_ACTION') {
            if (!window.multiplayerMode) {
                setTimeout(() => this.executeAIAction(), 1000);
            }
        }
        
        if (nextPhase === 'OPPONENT_DEFENSE') {
            if (!window.multiplayerMode) {
                setTimeout(() => this.executeAIDefense(), 1000);
            }
        }
        
        this.checkGameEndCondition();
        if (this.onStateChange) this.onStateChange();
    }
    
    cleanupBattle() {
        if (this.activeAttack) {
            this.lastBattle = {
                attack: { ...this.activeAttack },
                defense: this.activeDefense ? { ...this.activeDefense } : { defender: this.activeAttack.attacker === 'player' ? 'opponent' : 'player', type: 'Tank', cards: [], value: 0 },
                timestamp: new Date().toLocaleTimeString()
            };
            this.discardPile.push(...this.activeAttack.cards);
            if (this.activeAttack.jackCards) {
                this.discardPile.push(...this.activeAttack.jackCards);
            }
            this.activeAttack = null;
        }
        this.activeDefense = null;
        if (this.onStateChange) this.onStateChange();
    }
    
    resolveDamage(target, amount) {
        if (amount <= 0) return;
        
        // Add visual shake flags if we bind to UI
        if (target === 'player') {
            this.playerHP = Math.max(0, this.playerHP - amount);
            this.log(`Player takes ${amount} damage! Current HP: ${this.playerHP}`, 'damage');
            
            // Visual trigger in UI
            if (window.triggerShake) window.triggerShake('player');
        } else {
            this.opponentHP = Math.max(0, this.opponentHP - amount);
            this.log(`Rival takes ${amount} damage! Current HP: ${this.opponentHP}`, 'damage');
            
            // Visual trigger in UI
            if (window.triggerShake) window.triggerShake('opponent');
        }
        
        this.checkGameEndCondition();
    }
    
    checkGameEndCondition() {
        if (this.playerHP <= 0 && this.opponentHP <= 0) {
            this.log('CRITICAL DOUBLE K.O.! Both players hit 0 HP simultaneously. It\'s a Draw!', 'info');
            this.endGame('Draw');
            return true;
        }
        if (this.opponentHP <= 0) {
            this.log('VICTORY! The Rival HP is reduced to 0. Player wins the duel!', 'heal');
            this.endGame('Player');
            return true;
        }
        if (this.playerHP <= 0) {
            this.log('DEFEAT! Your HP is reduced to 0. Rival wins the duel.', 'damage');
            this.endGame('Rival');
            return true;
        }
        
        // Check if both deck and discard are exhausted and neither player can take action
        if (this.deck.length === 0 && this.discardPile.length === 0) {
            this.log('No cards remaining in the deck or discard pile. Game ends by depletion!', 'info');
            if (this.playerHP > this.opponentHP) {
                this.log(`Player has higher HP (${this.playerHP} vs ${this.opponentHP}). Player wins!`, 'heal');
                this.endGame('Player');
            } else if (this.opponentHP > this.playerHP) {
                this.log(`Rival has higher HP (${this.opponentHP} vs ${this.playerHP}). Rival wins!`, 'damage');
                this.endGame('Rival');
            } else {
                this.log(`Tied HP (${this.playerHP}). It's a Draw!`, 'info');
                this.endGame('Draw');
            }
            return true;
        }
        return false;
    }
    
    endGame(winner) {
        this.currentPhase = 'GAME_OVER';
        this.winner = winner;
        this.log(`=== GAME OVER: ${winner === 'Draw' ? 'IT IS A DRAW!' : winner.toUpperCase() + ' WINS!'} ===`, 'phase');
        if (this.onStateChange) this.onStateChange();
    }
    
    // ----------------------------------------------------
    // AI LOGIC - AUTO ACTIONS & DEFENSES
    // ----------------------------------------------------
    
    // Helper to scan hand for ALL valid plays
    getPossibleAttacks(hand) {
        const list = [];
        const numberCards = hand.filter(c => c.value >= 2 && c.value <= 10);
        const kings = hand.filter(c => c.rank === 'K');
        const jokers = hand.filter(c => c.rank === 'Joker');
        const queens = hand.filter(c => c.rank === 'Q');
        const jacks = hand.filter(c => c.rank === 'J');
        const aces = hand.filter(c => c.rank === 'A');
        
        // 1. Check all individual number cards (Strikes)
        for (const card of numberCards) {
            list.push({
                type: 'Strike',
                cards: [card],
                damage: card.value,
                description: `Strike: ${this.getCardText(card)}`
            });
        }
        
        // 2. Check individual Kings
        for (const card of kings) {
            list.push({
                type: 'King Attack',
                cards: [card],
                damage: 10,
                description: `King: ${this.getCardText(card)}`
            });
        }
        
        // 3. Check combinations of 2 cards (Pairs)
        for (let i = 0; i < hand.length; i++) {
            for (let j = i + 1; j < hand.length; j++) {
                const sub = [hand[i], hand[j]];
                const ev = evaluateCards(sub);
                if (ev.valid && ev.type === 'Pair') {
                    list.push({
                        type: 'Pair',
                        cards: sub,
                        damage: ev.damage,
                        description: ev.description,
                        wildAssignments: ev.wildAssignments || []
                    });
                }
            }
        }
        
        // 4. Check combinations of 3 cards (Combos: 3-of-a-Kind, Runs, Flushes, Straight Flushes)
        for (let i = 0; i < hand.length; i++) {
            for (let j = i + 1; j < hand.length; j++) {
                for (let k = j + 1; k < hand.length; k++) {
                    const sub = [hand[i], hand[j], hand[k]];
                    const ev = evaluateCards(sub);
                    if (ev.valid && !ev.type.includes('Heal') && ev.type !== 'Joker') {
                        list.push({
                            type: ev.type,
                            cards: sub,
                            damage: ev.damage,
                            description: ev.description,
                            wildAssignments: ev.wildAssignments || []
                        });
                    }
                }
            }
        }
        
        return list;
    }
    
    executeAIAction() {
        if (this.currentPhase !== 'OPPONENT_ACTION') return;
        this.log('Rival is thinking...', 'ai');
        
        const hand = this.opponentHand;
        
        // Extract useful sub-hands
        const queens = hand.filter(c => c.rank === 'Q');
        const jokers = hand.filter(c => c.rank === 'Joker');
        const jacks = hand.filter(c => c.rank === 'J');
        
        // Get all possible attacks
        const possibleAttacks = this.getPossibleAttacks(hand);
        
        // Determine if AI has Jacks to attach
        // AI will attach 1 Jack if it has 1, or 2 Jacks if it has >=2, to prevent defense
        const jacksToAttach = jacks.slice(0, 2);
        const unParryable = jacksToAttach.length >= 1;
        const unBlockable = jacksToAttach.length >= 2;
        const unDodgeable = jacksToAttach.length >= 2;
        const unSidestepable = jacksToAttach.length >= 2;
        
        // Priority 1: Lethal Strike
        // Check if any possible attack (plus optional jacks) deals damage >= player HP
        if (possibleAttacks.length > 0) {
            let bestLethal = null;
            for (const atk of possibleAttacks) {
                if (atk.damage >= this.playerHP) {
                    if (!bestLethal || atk.damage > bestLethal.damage) {
                        bestLethal = atk;
                    }
                }
            }
            
            if (bestLethal) {
                this.log(`AI priority triggered: LETHAL STRIKE!`, 'ai');
                this.opponentHand = this.opponentHand.filter(c => !bestLethal.cards.includes(c) && !jacksToAttach.includes(c));
                
                this.activeAttack = {
                    attacker: 'opponent',
                    type: bestLethal.type,
                    damage: bestLethal.damage,
                    description: bestLethal.description,
                    cards: bestLethal.cards,
                    jacksCount: jacksToAttach.length,
                    jackCards: jacksToAttach,
                    unParryable: unParryable,
                    unBlockable: unBlockable,
                    unDodgeable: unDodgeable,
                    unSidestepable: unSidestepable,
                    wildAssignments: bestLethal.wildAssignments || []
                };
                
                this.log(`Rival plays LETHAL attack: ${bestLethal.description}${jacksToAttach.length > 0 ? ` + ${jacksToAttach.length} Jack(s)` : ''}`, 'attack');
                this.transitionToPhase('PLAYER_DEFENSE');
                return;
            }
        }
        
        // Priority 2: Heal
        // If AI HP < 10 and holding Queen
        if (this.opponentHP < 10 && queens.length > 0) {
            this.log(`AI priority triggered: HEAL (HP < 10)`, 'ai');
            if (queens.length >= 2) {
                // Play Pair of Queens (heal 15)
                const playQueens = queens.slice(0, 2);
                this.opponentHand = this.opponentHand.filter(c => !playQueens.includes(c));
                this.discardPile.push(...playQueens);
                
                this.lastBattle = {
                    attack: {
                        attacker: 'opponent',
                        type: 'Double Queen Heal',
                        damage: 0,
                        heal: 15,
                        description: 'Pair of Queens: Heal 15 HP',
                        cards: [...playQueens]
                    },
                    defense: { defender: 'player', type: 'Heal Received', cards: [], value: 0 }
                };
                
                this.opponentHP = Math.min(this.startingHP, this.opponentHP + 15);
                this.log(`Rival discards Pair of Queens to heal 15 HP! Current HP: ${this.opponentHP}`, 'heal');
            } else {
                // Play single Queen (heal 5)
                const playQueen = queens[0];
                this.opponentHand = this.opponentHand.filter(c => c !== playQueen);
                this.discardPile.push(playQueen);
                
                this.lastBattle = {
                    attack: {
                        attacker: 'opponent',
                        type: 'Queen Heal',
                        damage: 0,
                        heal: 5,
                        description: 'Queen: Heal 5 HP',
                        cards: [playQueen]
                    },
                    defense: { defender: 'player', type: 'Heal Received', cards: [], value: 0 }
                };
                
                this.opponentHP = Math.min(this.startingHP, this.opponentHP + 5);
                this.log(`Rival discards Queen to heal 5 HP! Current HP: ${this.opponentHP}`, 'heal');
            }
            this.transitionToPhase('PLAYER_ACTION');
            return;
        }
        
        // Priority 3: Heavy Attack (highest value valid Combo)
        const combos = possibleAttacks.filter(atk => atk.type !== 'Strike' && atk.type !== 'King Attack');
        if (combos.length > 0) {
            // Sort by damage descending
            combos.sort((a, b) => b.damage - a.damage);
            const heavyCombo = combos[0];
            
            this.log(`AI priority triggered: HEAVY ATTACK (${heavyCombo.type})`, 'ai');
            this.opponentHand = this.opponentHand.filter(c => !heavyCombo.cards.includes(c) && !jacksToAttach.includes(c));
            
            this.activeAttack = {
                attacker: 'opponent',
                type: heavyCombo.type,
                damage: heavyCombo.damage,
                description: heavyCombo.description,
                cards: heavyCombo.cards,
                jacksCount: jacksToAttach.length,
                jackCards: jacksToAttach,
                unParryable: unParryable,
                unBlockable: unBlockable,
                unDodgeable: unDodgeable,
                unSidestepable: unSidestepable,
                wildAssignments: heavyCombo.wildAssignments || []
            };
            
            this.log(`Rival plays Combo: ${heavyCombo.description}${jacksToAttach.length > 0 ? ` + ${jacksToAttach.length} Jack(s)` : ''}`, 'attack');
            this.transitionToPhase('PLAYER_DEFENSE');
            return;
        }
        
        // Priority 4: Charge (If hand size is <= 2)
        if (hand.length <= 2) {
            this.log(`AI priority triggered: CHARGE (Hand size <= 2)`, 'ai');
            this.executeAICharge();
            return;
        }
        
        // Default action: King, Joker, Strike, or Charge
        // Check K
        const kings = hand.filter(c => c.rank === 'K');
        if (kings.length > 0) {
            const king = kings[0];
            this.opponentHand = this.opponentHand.filter(c => c !== king && !jacksToAttach.includes(c));
            
            this.activeAttack = {
                attacker: 'opponent',
                type: 'King Attack',
                damage: 10,
                description: `King Attack: ${this.getCardText(king)}`,
                cards: [king],
                jacksCount: 0,
                jackCards: [],
                unParryable: false,
                unBlockable: false,
                unDodgeable: false,
                unSidestepable: false
            };
            this.log(`Rival plays King Attack!`, 'attack');
            
            // Discard a card from player hand chosen randomly by AI
            if (this.playerHand.length > 0) {
                const idx = Math.floor(Math.random() * this.playerHand.length);
                const discarded = this.playerHand.splice(idx, 1)[0];
                this.discardPile.push(discarded);
                this.log(`Rival discards your card: ${this.getCardText(discarded)} using King!`, 'attack');
            } else {
                this.log('Rival plays King, but Player has no cards in hand to discard.', 'info');
            }
            
            this.transitionToPhase('PLAYER_DEFENSE');
            return;
        }
        
        // Check Joker (if player has >= 3 cards)
        if (jokers.length > 0 && this.playerHand.length >= 3) {
            const joker = jokers[0];
            this.opponentHand = this.opponentHand.filter(c => c !== joker);
            this.discardPile.push(joker);
            
            this.lastBattle = {
                attack: {
                    attacker: 'opponent',
                    type: 'Joker',
                    damage: 0,
                    description: 'Joker: Player discards hand & draws 3 cards',
                    cards: [joker]
                },
                defense: { defender: 'player', type: 'Hand Discarded', cards: [], value: 0 }
            };
            
            this.log(`Rival plays Joker! Player discards entire hand (${this.playerHand.length} cards)`, 'attack');
            this.discardPile.push(...this.playerHand);
            this.playerHand = [];
            
            this.log('Player draws 3 new cards.', 'info');
            for (let i = 0; i < 3; i++) {
                this.drawCard('player', false);
            }
            
            this.transitionToPhase('PLAYER_ACTION');
            return;
        }
        
        // Strike
        const strikes = possibleAttacks.filter(atk => atk.type === 'Strike');
        if (strikes.length > 0) {
            // Play highest strike
            strikes.sort((a, b) => b.damage - a.damage);
            const strike = strikes[0];
            
            this.opponentHand = this.opponentHand.filter(c => !strike.cards.includes(c) && !jacksToAttach.includes(c));
            
            this.activeAttack = {
                attacker: 'opponent',
                type: 'Strike',
                damage: strike.damage,
                description: strike.description,
                cards: strike.cards,
                jacksCount: jacksToAttach.length,
                jackCards: jacksToAttach,
                unParryable: unParryable,
                unBlockable: unBlockable,
                unDodgeable: unDodgeable,
                unSidestepable: unSidestepable
            };
            
            this.log(`Rival plays Strike: ${strike.description}${jacksToAttach.length > 0 ? ` + ${jacksToAttach.length} Jack(s)` : ''}`, 'attack');
            this.transitionToPhase('PLAYER_DEFENSE');
            return;
        }
        
        // If nothing else, Charge
        this.log('No valid attack in hand. Rival chooses to Charge.', 'ai');
        this.executeAICharge();
    }
    
    executeAICharge() {
        this.lastBattle = {
            attack: {
                attacker: 'opponent',
                type: 'Charge',
                damage: 0,
                description: 'Rival charges (draws 1 card)',
                cards: []
            },
            defense: { defender: 'player', type: 'Draw Pile', cards: [], value: 0 }
        };
        
        this.drawCard('opponent');
        this.log('Rival completed Charge.', 'info');
        this.transitionToPhase('PLAYER_ACTION');
    }
    
    playAIAceSidestep(ace) {
        this.activeDefense = { defender: 'opponent', type: 'Ace', cards: [ace], value: 'Ace' };
        this.opponentHand = this.opponentHand.filter(c => c !== ace);
        this.discardPile.push(ace);
        this.log('Rival plays Ace to Sidestep! Entire attack blocked. 0 damage taken.', 'block');
        this.cleanupBattle();
        this.transitionToPhase('OPPONENT_ACTION');
    }
    
    playAIJackDodge(jack, attack) {
        const blocked = Math.floor(attack.damage / 2);
        const netDmg = Math.ceil(attack.damage / 2);
        this.activeDefense = { defender: 'opponent', type: 'Dodge', cards: [jack], value: blocked };
        this.opponentHand = this.opponentHand.filter(c => c !== jack);
        this.discardPile.push(jack);
        this.log(`Rival plays Jack to Dodge! Blocks ${blocked} damage (half of ${attack.damage}).`, 'block');
        this.log(`Net damage taken: ${netDmg}`, 'damage');
        this.resolveDamage('opponent', netDmg);
        this.cleanupBattle();
        this.transitionToPhase('OPPONENT_ACTION');
    }
    
    playAIQueenQuickHeal(queen, attack) {
        this.activeDefense = { defender: 'opponent', type: 'QuickHeal', cards: [queen], value: 3 };
        this.opponentHand = this.opponentHand.filter(c => c !== queen);
        this.discardPile.push(queen);
        this.opponentHP = Math.min(this.startingHP, this.opponentHP + 3);
        this.log(`Rival plays Queen Quick Heal! Instantly heals 3 HP. Current HP: ${this.opponentHP}`, 'heal');
        this.log(`Rival takes ${attack.damage} damage.`, 'damage');
        this.resolveDamage('opponent', attack.damage);
        this.cleanupBattle();
        this.transitionToPhase('OPPONENT_ACTION');
    }
    
    playAIParry(parrySet, attack) {
        const defEval = evaluateCards(parrySet);
        this.activeDefense = {
            defender: 'opponent',
            type: 'Parry',
            cards: [...parrySet],
            value: defEval.damage
        };
        this.opponentHand = this.opponentHand.filter(c => !parrySet.includes(c));
        this.discardPile.push(...parrySet);
        
        const recoil = defEval.damage - attack.damage;
        this.log(`Rival PARRYS successfully with ${defEval.description}!`, 'block');
        this.log(`Rival takes 0 damage. Player takes ${recoil} recoil damage!`, 'damage');
        this.resolveDamage('player', recoil);
        this.cleanupBattle();
        this.transitionToPhase('OPPONENT_ACTION');
    }
    
    playAIBlock(bestBlock, attack) {
        const blockVal = bestBlock.reduce((s, c) => s + c.value, 0);
        this.activeDefense = {
            defender: 'opponent',
            type: 'Block',
            cards: [...bestBlock],
            value: blockVal
        };
        this.opponentHand = this.opponentHand.filter(c => !bestBlock.includes(c));
        this.discardPile.push(...bestBlock);
        
        const netDmg = Math.max(0, attack.damage - blockVal);
        this.log(`Rival blocks with: ${bestBlock.map(c => this.getCardText(c)).join(', ')} (Total Block: ${blockVal})`, 'block');
        this.log(`Net damage taken: ${netDmg}`, 'damage');
        this.resolveDamage('opponent', netDmg);
        this.cleanupBattle();
        this.transitionToPhase('OPPONENT_ACTION');
    }
    
    findAIParrySet(hand, attack) {
        const numberCards = hand.filter(c => c.value >= 2 && c.value <= 10);
        if (attack.type === 'Strike') {
            const singleParries = numberCards.filter(c => c.value > attack.damage);
            if (singleParries.length > 0) {
                singleParries.sort((a, b) => b.value - a.value);
                return [singleParries[0]];
            }
        } else if (attack.type !== 'King Attack') {
            const size = attack.cards.length;
            const subsets = this.getSubsetsOfSize(hand, size);
            let bestParryVal = -1;
            let parrySet = null;
            for (const sub of subsets) {
                const ev = evaluateCards(sub);
                if (ev.valid && ev.type === attack.type && ev.damage > attack.damage) {
                    if (ev.damage > bestParryVal) {
                        bestParryVal = ev.damage;
                        parrySet = sub;
                    }
                }
            }
            return parrySet;
        }
        return null;
    }
    
    findAIBestBlock(numberCards, targetBlock) {
        const subsets = this.getAllSubsets(numberCards);
        let validBlocks = [];
        for (const sub of subsets) {
            const sum = sub.reduce((s, c) => s + c.value, 0);
            if (sum >= targetBlock) {
                validBlocks.push({ cards: sub, sum: sum });
            }
        }
        if (validBlocks.length > 0) {
            validBlocks.sort((a, b) => {
                if (a.sum !== b.sum) return a.sum - b.sum;
                return a.cards.length - b.cards.length;
            });
            return validBlocks[0].cards;
        }
        return null;
    }
    
    executeAIDefense() {
        if (this.currentPhase !== 'OPPONENT_DEFENSE') return;
        this.log('Rival is deciding defense...', 'ai');
        
        const attack = this.activeAttack;
        if (!attack) return;
        
        const hand = this.opponentHand;
        const aces = hand.filter(c => c.rank === 'A');
        const jacks = hand.filter(c => c.rank === 'J');
        const queens = hand.filter(c => c.rank === 'Q');
        const numberCards = hand.filter(c => c.value >= 2 && c.value <= 10);
        
        // --- SPECIAL KING ATTACK DEFENSE FLOW ---
        if (attack.type === 'King Attack' && !this.kingDiscardResolved) {
            this.log('Rival is defending against King Attack (Ace check)...', 'ai');
            if (aces.length > 0 && !attack.unSidestepable) {
                this.playAIAceSidestep(aces[0]);
                return;
            } else {
                this.log('Rival has no Ace to block King! Player: select a card from Rival\'s hand to discard.', 'ai');
                this.pendingKingDiscard = 'opponent';
                if (this.onStateChange) this.onStateChange();
                return;
            }
        }
        
        // --- LETHAL SURVIVAL FLOW ---
        if (attack.damage >= this.opponentHP) {
            this.log(`AI priority triggered: LETHAL DANGER! HP ${this.opponentHP} <= Damage ${attack.damage}.`, 'ai');
            
            // 1. Parry
            if (!attack.unParryable) {
                const parrySet = this.findAIParrySet(hand, attack);
                if (parrySet) {
                    this.playAIParry(parrySet, attack);
                    return;
                }
            }
            
            // 2. Ace Sidestep
            if (aces.length > 0 && !attack.unSidestepable) {
                this.playAIAceSidestep(aces[0]);
                return;
            }
            
            // 3. Jack Dodge
            if (jacks.length > 0 && !attack.unDodgeable) {
                const netDmg = Math.ceil(attack.damage / 2);
                if (this.opponentHP > netDmg) {
                    this.playAIJackDodge(jacks[0], attack);
                    return;
                }
            }
            
            // 4. Queen Quick Heal
            if (queens.length > 0) {
                const finalHP = this.opponentHP + 3 - attack.damage;
                if (finalHP > 0) {
                    this.playAIQueenQuickHeal(queens[0], attack);
                    return;
                }
            }
            
            // 5. Standard Block
            if (!attack.unBlockable && numberCards.length > 0) {
                const targetBlock = attack.damage - this.opponentHP + 1;
                const bestBlock = this.findAIBestBlock(numberCards, targetBlock);
                if (bestBlock) {
                    this.playAIBlock(bestBlock, attack);
                    return;
                }
            }
            
            // If survival is impossible, play Queen Quick Heal or block with everything as last action
            if (queens.length > 0) {
                this.playAIQueenQuickHeal(queens[0], attack);
                return;
            }
            if (!attack.unBlockable && numberCards.length > 0) {
                this.playAIBlock(numberCards, attack);
                return;
            }
            
            // Tank lethal damage
            this.log('Rival cannot survive! Taking all damage.', 'ai');
            this.activeDefense = { defender: 'opponent', type: 'Tank', cards: [], value: 0 };
            this.resolveDamage('opponent', attack.damage);
            this.cleanupBattle();
            this.transitionToPhase('OPPONENT_ACTION');
            return;
        }
        
        // --- NON-LETHAL DEFENSE FLOW ---
        // Play Parry if available (free recoil damage!)
        if (!attack.unParryable) {
            const parrySet = this.findAIParrySet(hand, attack);
            if (parrySet) {
                this.playAIParry(parrySet, attack);
                return;
            }
        }
        
        // If damage >= 8, consider defensive options to mitigate
        if (attack.damage >= 8) {
            // Ace Sidestep
            if (attack.damage >= 12 && aces.length > 0 && !attack.unSidestepable) {
                this.playAIAceSidestep(aces[0]);
                return;
            }
            
            // Jack Dodge
            if (attack.damage >= 10 && jacks.length > 0 && !attack.unDodgeable) {
                this.playAIJackDodge(jacks[0], attack);
                return;
            }
            
            // Standard Block
            if (!attack.unBlockable && numberCards.length > 0) {
                const subsets = this.getAllSubsets(numberCards);
                let bestBlock = null;
                let bestBlockVal = 0;
                for (const sub of subsets) {
                    const sum = sub.reduce((s, c) => s + c.value, 0);
                    if (sum <= attack.damage && sum > bestBlockVal) {
                        bestBlockVal = sum;
                        bestBlock = sub;
                    }
                }
                if (bestBlock && bestBlockVal > 0) {
                    this.playAIBlock(bestBlock, attack);
                    return;
                }
            }
        }
        
        // Otherwise, tank
        this.log('Rival decides to tank the damage.', 'ai');
        this.activeDefense = { defender: 'opponent', type: 'Tank', cards: [], value: 0 };
        this.resolveDamage('opponent', attack.damage);
        this.cleanupBattle();
        this.transitionToPhase('OPPONENT_ACTION');
    }
    
    // Subset helpers for AI combinations
    
    getSubsetsOfSize(arr, size) {
        const result = [];
        const f = (active, rest) => {
            if (active.length === size) {
                result.push(active);
                return;
            }
            for (let i = 0; i < rest.length; i++) {
                f([...active, rest[i]], rest.slice(i + 1));
            }
        };
        f([], arr);
        return result;
    }
    
    getAllSubsets(arr) {
        return arr.reduce((subsets, value) => 
            subsets.concat(subsets.map(set => [value, ...set])),
            [[]]
        ).filter(sub => sub.length > 0); // exclude empty set
    }
    
    // ----------------------------------------------------
    // ADMIN / DEBUG CONTROLS & HOOKS
    // ----------------------------------------------------
    
    debugTweakHP(target, newHP) {
        const val = parseInt(newHP);
        if (isNaN(val)) return false;
        
        if (target === 'player') {
            this.playerHP = val;
            this.log(`[DEBUG] Set Player HP to ${val}`, 'info');
        } else {
            this.opponentHP = val;
            this.log(`[DEBUG] Set Rival HP to ${val}`, 'info');
        }
        
        this.checkGameEndCondition();
        if (this.onStateChange) this.onStateChange();
        return true;
    }
    
    debugForceDraw(target, cardId) {
        // Find card in deck
        const cardIndex = this.deck.findIndex(c => c.id === cardId);
        if (cardIndex === -1) return false;
        
        const card = this.deck.splice(cardIndex, 1)[0];
        
        if (target === 'player') {
            this.playerHand.push(card);
            this.log(`[DEBUG] Forced Player to draw: ${this.getCardText(card)}`, 'info');
        } else {
            this.opponentHand.push(card);
            this.log(`[DEBUG] Forced Rival to draw: ${this.getCardText(card)}`, 'info');
        }
        
        if (this.onStateChange) this.onStateChange();
        return true;
    }
    
    debugInjectCard(target, rank, suit = null) {
        let value = parseInt(rank);
        if (isNaN(value)) {
            if (rank === 'J') value = 11;
            else if (rank === 'Q') value = 12;
            else if (rank === 'K') value = 13;
            else if (rank === 'A') value = 14;
            else if (rank === 'Joker') value = 0;
        }
        
        const isJoker = rank === 'Joker';
        const card = {
            id: `INJECTED-${rank}-${suit || 'Joker'}-${Math.floor(Math.random()*1000)}`,
            suit: suit,
            rank: rank,
            value: value,
            isWild: rank === 'A',
            isJoker: isJoker
        };
        
        if (target === 'player') {
            this.playerHand.push(card);
            this.log(`[DEBUG] Injected card into Player hand: ${this.getCardText(card)}`, 'info');
        } else {
            this.opponentHand.push(card);
            this.log(`[DEBUG] Injected card into Rival hand: ${this.getCardText(card)}`, 'info');
        }
        
        if (this.onStateChange) this.onStateChange();
        return true;
    }
    
    debugForceNextDraw(cardId) {
        const cardIndex = this.deck.findIndex(c => c.id === cardId);
        if (cardIndex === -1) return false;
        
        const card = this.deck.splice(cardIndex, 1)[0];
        this.deck.push(card); // Put it at the very top of the stack (which is popped)
        this.log(`[DEBUG] Forced next draw card to be: ${this.getCardText(card)}`, 'info');
        
        if (this.onStateChange) this.onStateChange();
        return true;
    }
}

// Export for browser
window.SUITS = SUITS;
window.RANKS = RANKS;
window.GameState = GameState;
window.evaluateCards = evaluateCards;
window.generateDeck = generateDeck;
