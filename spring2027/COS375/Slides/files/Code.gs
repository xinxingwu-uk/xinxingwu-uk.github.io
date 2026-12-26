function doGet() {
    return HtmlService.createHtmlOutputFromFile('Index').setTitle('Cloud Tic-Tac-Toe').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function folder_() {
    const p = PropertiesService.getScriptProperties();
    let id = p.getProperty('GAME_FOLDER');
    if (!id) {
        id = DriveApp.createFolder('CloudTicTacToe').getId();
        p.setProperty('GAME_FOLDER', id);
    }
    return DriveApp.getFolderById(id);
}

function locked_(fn) {
    const l = LockService.getScriptLock();
    l.waitLock(10000);
    try {
        return fn();
    } finally {
        l.releaseLock();
    }
}

function key_() {
    return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
}

function load_(id) {
    if (!/^[a-f0-9]{32}$/.test(id)) throw Error('Invalid room code');
    const cache = CacheService.getScriptCache();
    const fid = cache.get('file:' + id);
    if (fid) {
        try {
            const f = DriveApp.getFileById(fid);
            return [f, JSON.parse(f.getBlob().getDataAsString())];
        } catch (e) {
            cache.remove('file:' + id);
        }
    }
    const it = folder_().getFilesByName(id + '.json');
    if (!it.hasNext()) throw Error('Room not found');
    const f = it.next();
    cache.put('file:' + id, f.getId(), 21600);
    return [f, JSON.parse(f.getBlob().getDataAsString())];
}

function role_(g, k) {
    if (k && k === g.x) return 'X';
    if (k && k === g.o) return 'O';
    throw Error('Invalid player key');
}

function view_(g, k) {
    return {
        id: g.id,
        role: role_(g, k),
        board: g.board,
        turn: g.turn,
        result: g.result,
        ready: !!g.o,
        round: g.round,
        version: g.version,
        score: g.score
    };
}

function createGame() {
    return locked_(() => {
        const g = {
            id: Utilities.getUuid().replace(/-/g, ''),
            x: key_(),
            o: null,
            board: Array(9).fill(''),
            turn: 'X',
            result: '',
            round: 1,
            version: 0,
            score: {
                X: 0,
                O: 0,
                draw: 0
            }
        };
        const f = folder_().createFile(g.id + '.json', JSON.stringify(g), MimeType.PLAIN_TEXT);
        CacheService.getScriptCache().put('file:' + g.id, f.getId(), 21600);
        cacheGame_(g);
        return {
            key: g.x,
            state: view_(g, g.x)
        };
    });
}

function joinGame(id) {
    return locked_(() => {
        const [f, g] = load_(id);
        if (g.o) throw Error('Room already has two players');
        g.o = key_();
        g.version++;
        CacheService.getScriptCache().remove('game:' + g.id);
        f.setContent(JSON.stringify(g));
        cacheGame_(g);
        return {
            key: g.o,
            state: view_(g, g.o)
        };
    });
}

function cacheGame_(g) {
    try {
        CacheService.getScriptCache().put('game:' + g.id, JSON.stringify(g), 600);
    } catch (e) {}
}

function getGame(id, k) {
    if (!/^[a-f0-9]{32}$/.test(id)) throw Error('Invalid room code');
    const c = CacheService.getScriptCache().get('game:' + id);
    if (c) return view_(JSON.parse(c), k);
    return locked_(() => {
        const [, g] = load_(id);
        cacheGame_(g);
        return view_(g, k);
    });
}

function move(id, k, i, version) {
    return locked_(() => {
        const [f, g] = load_(id), r = role_(g, k);
        if (g.version !== version || !g.o || g.result || g.turn !== r || !Number.isInteger(i) || i < 0 || i > 8 || g.board[i]) throw Error('Move unavailable. Refresh and try again.');
        g.board[i] = r;
        const lines = [
            [0, 1, 2],
            [3, 4, 5],
            [6, 7, 8],
            [0, 3, 6],
            [1, 4, 7],
            [2, 5, 8],
            [0, 4, 8],
            [2, 4, 6]
        ];
        if (lines.some(a => a.every(j => g.board[j] === r))) g.result = r;
        else if (g.board.every(Boolean)) g.result = 'draw';
        else g.turn = r === 'X' ? 'O' : 'X';
        if (g.result) g.score[g.result]++;
        g.version++;
        CacheService.getScriptCache().remove('game:' + g.id);
        f.setContent(JSON.stringify(g));
        cacheGame_(g);
        return view_(g, k);
    });
}

function again(id, k, version) {
    return locked_(() => {
        const [f, g] = load_(id);
        role_(g, k);
        if (!g.result || g.version !== version) throw Error('Round already changed');
        g.board = Array(9).fill('');
        g.result = '';
        g.round++;
        g.turn = g.round % 2 ? 'X' : 'O';
        g.version++;
        CacheService.getScriptCache().remove('game:' + g.id);
        f.setContent(JSON.stringify(g));
        cacheGame_(g);
        return view_(g, k);
    });
}