// =============================
// 🔧 ユーティリティ関数群
// =============================

// CSVの1行をカンマで区切って配列に変換
function parseCSVLine(line) {
    const result = [];
    let current = '', inQuotes = false;
    for (let char of line) {
        if (char === '"') inQuotes = !inQuotes;
        else if (char === ',' && !inQuotes) {
            result.push(current);
            current = '';
        } else current += char;
    }
    result.push(current);
    return result;
}

// 配列をシャッフル
function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
}

// 画面の向きを判定（縦: portrait / 横: landscape）
function getOrientation() {
    return window.innerWidth > window.innerHeight ? 'landscape' : 'portrait';
}

// プログレスバーを更新
function updateProgressBar(progress) {
    const bar = document.getElementById('progressBar');
    bar.style.width = `${progress}%`;
    bar.textContent = `${progress}%`;
}

// タイマーを開始
function startTimer() {
    QuizManager.elapsedSeconds = 0;
    document.getElementById('timer').textContent = '00:00';
    document.getElementById('timer').style.display = 'block';
    if (QuizManager.timerInterval) clearInterval(QuizManager.timerInterval);
    QuizManager.timerInterval = setInterval(() => {
        QuizManager.elapsedSeconds++;
        const min = String(Math.floor(QuizManager.elapsedSeconds / 60)).padStart(2, '0');
        const sec = String(QuizManager.elapsedSeconds % 60).padStart(2, '0');
        document.getElementById('timer').textContent = `${min}:${sec}`;
    }, 1000);
}

// タイマーを停止
function stopTimer() {
    document.getElementById('timer').style.display = 'none';
    if (QuizManager.timerInterval) clearInterval(QuizManager.timerInterval);
}

// =============================
// 🧠 クイズの状態・ロジック管理
// =============================
const QuizManager = {
    // クイズの状態を保持する変数
    questions: [],
    selectedQuestions: [],
    currentQuestion: 0,
    score: 0,
    wrongAnswers: 0,
    isDebugMode: false,
    showAnswer: false,
    timerInterval: null,
    elapsedSeconds: 0,
    minQuestionCount: 1,
    maxQuestionCount: 100,
    settings: {
        selectedFile: 'CSV/ENG_J1_fix.csv',
        questionCount: 10,
        debugModeType: 'single',
        specificQuestion: 1,
        questionRangeStart: 1,
        questionRangeEnd: 10
    },
    _imgElement: null,

    //クイズの結果を保存するデータ
    wrongAnswersLog: [],

    // クイズの読み込み（CSV取得）
    loadQuestions() {
        console.log(this.settings.selectedFile);

        fetch(this.settings.selectedFile)
            .then(response => {
                if (!response.ok) throw new Error(`HTTPエラー: ${response.status}`);
                return response.text();
            })
            .then(csv => {
                try {
                    if (csv.charCodeAt(0) === 0xFEFF) {
                        csv = csv.slice(1);
                    }
                    this.processCSV(csv);
                } catch (e) {
                    console.error('processCSV 内エラー:', e);
                    alert('CSVファイルの処理中にエラーが発生しました。');
                    document.getElementById('loading').style.display = 'none';
                }
                // 出題設定に応じて問題を準備
                this.prepareQuestions();

                this.currentQuestion = 0;
                this.score = 0;
                this.wrongAnswers = 0;
                this.wrongAnswersLog = [];
                this.displayQuestion();

                showScreen('quizScreen');

                //各種リセット
                document.getElementById('lamp1').classList.remove('lit');
                document.getElementById('lamp2').classList.remove('lit');
                document.getElementById('lamp3').classList.remove('lit');
                updateProgressBar(0);

                //タイマー開始
                startTimer();
                document.getElementById('loading').style.display = 'none';

            })
            .catch(error => {
                console.error('読み込み失敗:', error);
                alert('ファイルの読み込みに失敗しました。');
                document.getElementById('loading').style.display = 'none';
            });

        document.getElementById('loading').style.display = 'block';

    },

    // CSVテキストをパースし、問題リストに変換
    processCSV(csv) {
        const lines = csv.split('\n').map(line => line.trim()).filter(line => line);
        const startIndex = 2;
        const actualEndIndex = lines.length - 1;
        this.questions = [];

        for (let i = startIndex; i <= actualEndIndex; i++) {
            const data = parseCSVLine(lines[i]);
            if (data.length < 5 || isNaN(parseInt(data[0]))) continue;

            const choices = data.slice(2, 6).filter(c => c).map(c => c.replace(/^['"]|['"]$/g, ''));
            if (choices.length === 0) continue;

            const imageValue = data.length > 7 && data[7].trim() !== '' ? data[7].trim() : null;

            this.questions.push({
                number: parseInt(data[0]),
                question: data[1],
                choices,
                answer: choices[0],
                image: imageValue
            });
        }

        this.questions.sort((a, b) => a.number - b.number);
        this.maxQuestionCount = this.questions.length;

        // 出題数が多すぎる場合は修正
        if (this.settings.questionCount > this.maxQuestionCount) {
            this.settings.questionCount = this.maxQuestionCount;
            document.getElementById('questionCountDisplay').textContent = this.settings.questionCount;
        }

        if (this.maxQuestionCount === 0) {
            alert('問題が見つかりません。');
            document.getElementById('loading').style.display = 'none';
            return;
        }
    },

    // 出題方法に応じて問題を抽出
    prepareQuestions() {
        if (this.isDebugMode && this.settings.debugModeType === 'single') {
            const specific = parseInt(this.settings.specificQuestion);
            const found = this.questions.find(q => q.number === specific);
            if (!found) return alert(`問題番号(${specific})が見つかりません。`);
            this.selectedQuestions = [found];
        } else if (this.isDebugMode && this.settings.debugModeType === 'range') {
            const start = parseInt(this.settings.questionRangeStart);
            const end = parseInt(this.settings.questionRangeEnd);
            this.selectedQuestions = this.questions.filter(q => q.number >= start && q.number <= end);
        } else {
            shuffleArray(this.questions);
            this.selectedQuestions = this.questions.slice(0, this.settings.questionCount);
        }

        this.displayQuestion();
    },

    // 現在の問題を表示
    displayQuestion() {
        const questionData = this.selectedQuestions[this.currentQuestion];
        const container = document.getElementById('question');
        //console.log(questionData);
        container.innerHTML = `問題 ${this.currentQuestion + 1}: ${questionData.question.replace(/\\n/g, '<br>')}`;

        // デバッグモード時に正解を表示
        if (this.isDebugMode && this.showAnswer) {
            console.log(questionData.answer);
        }

        // 問題に画像がある場合は表示
        if (questionData.image) {
            console.log(questionData.image);
            this._imgElement.src = questionData.image;
            this._imgElement.style.display = 'block';
        }
        else {
            this._imgElement.style.display = 'none';
        }

        // 選択肢を表示
        const options = [...questionData.choices];
        shuffleArray(options);
        renderOptions(options, questionData.answer);

        document.getElementById('nextButton').style.display = 'none';

        MathJax.typeset();
    },

    // 次の問題へ進む（終了条件あり）
    nextQuestion() {
        const data = this.selectedQuestions[this.currentQuestion];
        if (window.isDontKnow || window.selectedOption !== data.answer) {
            this.wrongAnswers++;

            //誤答のログをとる
            if (window.isDontKnow) {
                this.wrongAnswersLog.push({
                    number: this.selectedQuestions[this.currentQuestion].number,
                    type: 'dont_know',
                    selected: null,
                    correct: this.selectedQuestions[this.currentQuestion].answer
                })
            }
            else {
                this.wrongAnswersLog.push({
                    number: this.selectedQuestions[this.currentQuestion].number,
                    type: 'wrong',
                    selected: window.selectedOption,
                    correct: this.selectedQuestions[this.currentQuestion].answer
                })
            }

            // 間違えた回数に応じてランプを点灯
            const lamps = [
                document.getElementById('lamp1'),
                document.getElementById('lamp2'),
                document.getElementById('lamp3')
            ];
            for (let i = 0; i < this.wrongAnswers && i < 3; i++) {
                lamps[i].classList.add('lit');
            }
        } else this.score++;

        this.currentQuestion++;
        const progress = Math.round((this.currentQuestion / this.selectedQuestions.length) * 100);
        updateProgressBar(progress);

        if (this.wrongAnswers >= 3 || this.currentQuestion >= this.selectedQuestions.length) return this.showScore();

        this.displayQuestion();
    },

    // 結果を表示
    showScore() {
        stopTimer();

        //スコア保存
        //sendResultToServer();

        //document.getElementById('scoreNum').innerHTML = this.score;
        showScreen('resultScreen');
    }
};

// =============================
// 🖼 選択肢などUI描画関連
// =============================

// 選択肢＋「わからない」ボタンを描画
function renderOptions(options, correctAnswer) {
    const container = document.getElementById('options');
    container.innerHTML = '';
    const orientation = getOrientation();
    container.className = 'options ' + orientation;

    options.forEach(option => {
        const div = document.createElement('div');
        div.className = 'option';
        div.innerText = option;
        div.onclick = () => selectOption(option, false);
        container.appendChild(div);
    });

    const dontKnow = document.createElement('div');
    dontKnow.className = 'option dont-know';
    dontKnow.innerText = 'わからない';
    dontKnow.onclick = () => selectOption(null, true);
    container.appendChild(dontKnow);
}

// 選択肢がクリックされたときの処理
function selectOption(selected, isDontKnow) {
    const options = document.querySelectorAll('.option');
    options.forEach(o => o.classList.remove('selected'));
    window.isDontKnow = isDontKnow;
    window.selectedOption = selected;
    if (selected == null) {
        document.querySelector('.option.dont-know').classList.add('selected');
    } else {
        const selectedElement = Array.from(options).find(o => o.innerText === selected);
        if (selectedElement) selectedElement.classList.add('selected');
    }
    document.getElementById('nextButton').style.display = 'block';
}

// 指定した画面だけを表示する関数
function showScreen(screenId) {
    const screens = [
        "loginScreen",
        "titleScreen",
        "settingScreen",
        "quizScreen",
        "resultScreen",
        "dataScreen"
    ];
    screens.forEach(id => {
        const el = document.getElementById(id);
        if (id === screenId) {
            el.classList.remove("hidden");
        } else {
            el.classList.add("hidden");
        }
    });

    //教科選択ならメダル表示処理

    //統計画面ならグラフ表示処理
    if (screenId === 'dataScreen') renderDataScreen();
}
// =============================
// 🔁 イベント設定
// =============================

// ニックネーム入力でEnterまたはログインボタンが押されたときの処理
function handleLogin() {
    const nickname = document.getElementById('nicknameInput').value.trim();
    if (!nickname) return alert('ニックネームを入力してください');

    //nophp用
    localStorage.setItem('nickname', nickname);
    showScreen('titleScreen');

    /*
    fetch('PHP/login.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname })
    })
        .then(res => res.json())
        .then(data => {
            localStorage.setItem('nickname', nickname);
            showScreen('titleScreen');
        })
        .catch(() => alert('サーバー通信に失敗しました'));
    */
}

//サーバーにデータを送信
function sendResultToServer() {
    const nickname = localStorage.getItem('nickname');
    if (!nickname) return;

    const resultData = {
        nickname,
        file: QuizManager.settings.selectedFile,
        total: QuizManager.currentQuestion,
        correct: QuizManager.score,
        mistakes: QuizManager.wrongAnswersLog
    };

    fetch('PHP/submit_result.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(resultData)
    })
        .then(res => res.json())
        .then(data => console.log('送信成功', data))
        .catch(err => console.error('送信失敗', err));
    console.log(resultData);
}

//統計ページの描画
let radarChartInstance = null; //グローバル変数
function renderDataScreen() {

    //nophp用
    return;

    const nickname = localStorage.getItem('nickname');
    document.getElementById('nicknameDisplay').textContent = nickname ?? '未ログイン';

    // 複数CSVを教科にマッピングする定義
    const subjectPatterns = {
        //'国語': ['CSV/JAP', 'CSV/KOKUGO'],
        '数学': ['CSV/MAT_J3.csv'],
        '英語': ['CSV/ENG_J1_fix.csv', 'CSV/ENG_J2_fix.csv', 'CSV/ENG_J3_fix.csv'],
        //'理科': ['CSV/SCI'],
        '社会': ['CSV/JHI.csv']
    };

    // CSVファイル名から教科名を取得する関数
    function getSubjectName(file) {
        for (const [subject, patterns] of Object.entries(subjectPatterns)) {
            if (patterns.some(prefix => file.startsWith(prefix))) {
                return subject;
            }
        }
        return 'その他';
    }

    fetch(`PHP/get_results.php?nickname=${encodeURIComponent(nickname)}`)
        .then(res => res.json())
        .then(data => {
            const subjectData = {};
            Object.keys(subjectPatterns).forEach(subject => {
                subjectData[subject] = {
                    total: 0,
                    correct: 0,
                    mistakes: {} // 問題番号 => 回数・タイプ記録
                };
            });

            for (const row of data) {
                const subject = getSubjectName(row.file);
                if (!subjectData[subject]) continue;

                subjectData[subject].total += row.total;
                subjectData[subject].correct += row.correct;

                const mistakes = row.mistake_details || [];
                for (const m of mistakes) {
                    const key = m.number;
                    if (!subjectData[subject].mistakes[key]) {
                        subjectData[subject].mistakes[key] = { count: 0, types: {} };
                    }
                    subjectData[subject].mistakes[key].count++;
                    subjectData[subject].mistakes[key].types[m.type] =
                        (subjectData[subject].mistakes[key].types[m.type] || 0) + 1;
                }
            }

            // ✅ レーダーチャートの描画
            const labels = Object.keys(subjectPatterns);
            const dataSet = labels.map(label => {
                const d = subjectData[label];
                return d.total ? Math.round((d.correct / d.total) * 100) : 0;
            });
            if (radarChartInstance) {
                radarChartInstance.destroy(); // 既存のグラフを破棄
            }
            radarChartInstance = new Chart(document.getElementById('radarChart'), {
                type: 'radar',
                data: {
                    labels,
                    datasets: [{
                        label: '正答率 (%)',
                        data: dataSet,
                        backgroundColor: 'rgba(54, 162, 235, 0.2)',
                        borderColor: 'rgba(54, 162, 235, 1)',
                        pointBackgroundColor: 'rgba(54, 162, 235, 1)'
                    }]
                },
                options: {
                    responsive: true,
                    scales: {
                        r: {
                            suggestedMin: 0,
                            suggestedMax: 100,
                            ticks: { stepSize: 20 }
                        }
                    }
                }
            });

            // ✅ よく間違える問題一覧を生成
            const container = document.getElementById('subjectMistakeList');
            container.innerHTML = '';
            for (const subject in subjectData) {
                const s = subjectData[subject];
                const mistakeEntries = Object.entries(s.mistakes);
                if (mistakeEntries.length === 0) continue;

                mistakeEntries.sort((a, b) => {
                    const diff = b[1].count - a[1].count;
                    if (diff !== 0) return diff;
                    return Math.random() < 0.5 ? -1 : 1; // 同率ならランダム
                });

                const topMistakes = mistakeEntries.slice(0, 5).map(([number, data]) => {
                    return `問題${number}（${data.count}回）`;
                });

                const section = document.createElement('div');
                section.className = 'subject-section';
                section.innerHTML = `
            <h3>🔍 ${subject}：よく間違える問題</h3>
            <ul>
              ${topMistakes.map(m => `<li>${m}</li>`).join('')}
            </ul>
          `;
                container.appendChild(section);
            }
        })
        .catch(err => {
            console.error('統計取得エラー', err);
            document.getElementById('subjectMistakeList').textContent = 'データ取得に失敗しました。';
        });
}

// 画面リサイズ時に再描画
window.addEventListener('resize', () => {
    if (typeof selectedQuestions !== 'undefined' && selectedQuestions.length > 0 &&
        typeof currentQuestion !== 'undefined' && currentQuestion < selectedQuestions.length) {
        const questionData = selectedQuestions[currentQuestion];
        const options = [...questionData.choices];
        renderOptions(options, questionData.answer);
    }
});

//イベントリスナー追加
document.addEventListener('DOMContentLoaded', () => {
    //ログイン
    const nameIn = document.getElementById('nicknameInput');
    if (nameIn) nameIn.addEventListener('keydown', e => { if (e.key === "Enter") handleLogin(); });

    const loginBtn = document.getElementById('loginBtn');
    if (loginBtn) loginBtn.addEventListener('click', () => { handleLogin(); });

    //教科選択ボタン
    const subjectBtns = document.getElementById('selectSubject');
    if (subjectBtns) {
        Array.from(subjectBtns.children).forEach(element => {
            element.addEventListener('click', () => {
                document.getElementById("subjectTitle").innerText = "🎓 Study's GRIT　" + element.innerText;
                QuizManager.settings.selectedFile = element.value;
                showScreen('settingScreen');
            })
        });
    }

    //レベル選択
    const levelBtns = document.getElementById('selectLevel');
    if (levelBtns) {
        Array.from(levelBtns.children).forEach(element => {
            element.addEventListener('click', () => {
                console.log(element.value);
                QuizManager.settings.questionCount = element.value;
                QuizManager.loadQuestions();
            })
        });
    }

    //リトライ
    const retryBtn = document.getElementById('retryQuizBtn');
    if (retryBtn) retryBtn.addEventListener('click', () => { QuizManager.loadQuestions(); });

    //統計画面へ
    const dataBtn = document.getElementById('goDataBtn');
    if (dataBtn) dataBtn.addEventListener('click', () => { showScreen('dataScreen'); });

    //タイトルへ戻るボタンを一括で処理
    const returnBtns = Array.from(document.getElementsByClassName('return-button'));
    returnBtns.forEach(element => {
        element.addEventListener('click', () => { showScreen('titleScreen'); });
        console.log(element.id);
    });

    //出題のたびにGetElementするのではなく、最初に１回だけ
    QuizManager._imgElement = document.getElementById("questionImg");

    //自動ログイン処理
    const savedName = localStorage.getItem('nickname');
    if (savedName) {
        /*
        fetch('PHP/login.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nickname: savedName })
        })
            .then(res => res.json())
            .then(data => {
                showScreen('titleScreen');
            })
            .catch(() => showScreen('loginScreen'));
        */
        //nophp用
        showScreen('titleScreen');
    } else {
        showScreen('loginScreen');
    }
    document.getElementById("firstLoading").style.display = "none";
    console.log("passed");
});

