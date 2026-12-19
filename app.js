
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const screens = ["rules-screen", "game-screen", "result-screen"];
  const tracks = Array.isArray(window.TRACKS) ? window.TRACKS : [];

  const state = {
    answers: Array.from({ length: 8 }, () => ({
      a: "",
      b: "",
      composer: ""
    })),
    currentAudio: null,
    currentButton: null
  };

  // 画面切り替え
  function showScreen(id) {
    screens.forEach((screenId) => {
      const screen = $(screenId);
      if (screen) screen.hidden = screenId !== id;
    });
    window.scrollTo(0, 0);
  }

  // 番号から楽曲データを取得
  function trackById(id) {
    return tracks.find(
      (track) => Number(track.id) === Number(id)
    );
  }

  // 再生停止
  function stopAudio() {
    if (state.currentAudio) {
      state.currentAudio.pause();
      state.currentAudio.currentTime = 0;
      state.currentAudio = null;
    }

    if (state.currentButton) {
      state.currentButton.classList.remove("playing");

      const stateLabel =
        state.currentButton.querySelector(".track-state");

      if (stateLabel) stateLabel.textContent = "PLAY";

      state.currentButton = null;
    }
  }

  // 楽曲を再生（ゲーム画面・結果画面で共通）
  function playTrack(track, button, messageId) {

    // 再生中のボタンをもう一度押した場合は停止
    if (state.currentButton === button) {
      stopAudio();
      return;
    }

    stopAudio();

    const audio = new Audio(
      `assets/audio/${track.audio}`
    );

    state.currentAudio = audio;
    state.currentButton = button;

    button.classList.add("playing");
    button.querySelector(".track-state").textContent =
      "PLAYING";

    audio.addEventListener("ended", () => {
      if (state.currentAudio === audio) {
        stopAudio();
      }
    });

    audio.addEventListener("error", () => {
      if (state.currentAudio === audio) {
        stopAudio();
      }

      const message = $(messageId);

      if (message) {
        message.textContent =
          `音声ファイルを読み込めません：${track.audio}`;
      }
    }, { once: true });

    audio.play().catch(() => {
      if (state.currentAudio === audio) {
        stopAudio();
      }

      const message = $(messageId);

      if (message) {
        message.textContent =
          `音声ファイルを確認してください：${track.audio}`;
      }
    });
  }

  // 16個の再生ボタンを生成
  function buildTrackButtons() {
    const grid = $("track-grid");
    if (!grid) return;

    grid.innerHTML = "";

    tracks.forEach((track) => {
      const cell = document.createElement("div");
      cell.className = "track-cell";

      const button = document.createElement("button");
      button.className = "track-button";
      button.type = "button";

      button.innerHTML = `
        <span class="track-number">
          ${String(track.id).padStart(2, "0")}
        </span>
        <span class="track-state">PLAY</span>
      `;

      button.setAttribute(
        "aria-label",
        `楽曲 ${track.id} を再生`
      );

      button.addEventListener("click", () =>
        playTrack(track, button, "game-message")
      );

      cell.appendChild(button);
      grid.appendChild(cell);
    });
  }

  // 選択済みの番号を除外した選択肢を生成
  function optionMarkup(selected, rowIndex, slotKey) {
    const used = new Set();

    state.answers.forEach((answer, index) => {

      if (index !== rowIndex || slotKey !== "a") {
        if (answer.a) used.add(answer.a);
      }

      if (index !== rowIndex || slotKey !== "b") {
        if (answer.b) used.add(answer.b);
      }

    });

    let html = '<option value="">選択</option>';

    for (let number = 1; number <= 16; number += 1) {
      const value = String(number);

      const disabled =
        used.has(value) && selected !== value;

      html += `
        <option
          value="${value}"
          ${selected === value ? "selected" : ""}
          ${disabled ? "disabled" : ""}
        >
          ${String(number).padStart(2, "0")}
        </option>
      `;
    }

    return html;
  }

  // ペア選択欄を生成
  function renderPairRows() {
    const container = $("pair-rows");
    if (!container) return;

    container.innerHTML = "";

    state.answers.forEach((answer, index) => {

      const row = document.createElement("div");
      row.className = "pair-row";

      row.innerHTML = `
        <div class="pair-selects">
          <span class="pair-label">
            ${String(index + 1).padStart(2, "0")}
          </span>

          <select aria-label="ペア${index + 1}の1曲目">
            ${optionMarkup(answer.a, index, "a")}
          </select>

          <span class="pair-separator">+</span>

          <select aria-label="ペア${index + 1}の2曲目">
            ${optionMarkup(answer.b, index, "b")}
          </select>
        </div>

        <input
          class="composer-input"
          type="text"
          maxlength="80"
          placeholder="作曲者名を入力（任意）"
          aria-label="ペア${index + 1}の作曲者名"
        >
      `;

      const selects = row.querySelectorAll("select");
      const composerInput = row.querySelector("input");

      // 1曲目の変更
      selects[0].addEventListener("change", (event) => {
        answer.a = event.target.value;
        renderPairRows();
      });

      // 2曲目の変更
      selects[1].addEventListener("change", (event) => {
        answer.b = event.target.value;
        renderPairRows();
      });

      // 作曲者名の入力
      composerInput.value = answer.composer;

      composerInput.addEventListener("input", (event) => {
        answer.composer = event.target.value;
      });

      container.appendChild(row);
    });

    updateSubmitState();
  }

  // 全8組が選択されているか確認
  function updateSubmitState() {
    const submitButton = $("submit-button");
    if (!submitButton) return;

    const complete = state.answers.every((answer) =>
      answer.a !== "" &&
      answer.b !== "" &&
      answer.a !== answer.b
    );

    submitButton.disabled = !complete;
  }

  // 回答をすべてリセット
  function resetGame() {
    stopAudio();

    state.answers = Array.from(
      { length: 8 },
      () => ({
        a: "",
        b: "",
        composer: ""
      })
    );

    const message = $("game-message");
    if (message) message.textContent = "";

    renderPairRows();
  }

  // 作曲者名の表記を比較しやすくする
  function normalize(value) {
    return String(value || "")
      .normalize("NFKC")
      .trim()
      .replace(/\s+/g, "")
      .toLowerCase();
  }

  // 採点
  function evaluate() {
    stopAudio();

    let score = 0;

    const submitted = state.answers.map((answer) => {

      const first = trackById(answer.a);
      const second = trackById(answer.b);

      if (!first || !second) return null;

      // ペアが正解か
      const pairCorrect =
        first.composer === second.composer;

      // 作曲者名も正解か（data.js の aliases の別表記も正解にする）
      const acceptedNames = [
        first.composer,
        ...(Array.isArray(first.aliases) ? first.aliases : [])
      ];

      const composerCorrect =
        pairCorrect &&
        acceptedNames.some(
          (name) =>
            normalize(answer.composer) === normalize(name)
        );

      if (pairCorrect) score += 1;
      if (composerCorrect) score += 1;

      return {
        answer,
        first,
        second,
        pairCorrect,
        composerCorrect
      };
    });

    if (submitted.some((item) => item === null)) return;

    $("score-value").textContent =
      String(score).padStart(2, "0");

    renderResults(submitted);
    showScreen("result-screen");
  }

  // 結果画面の生成
  // 自分の回答を中心に1組ずつ表示し、正解と再生ボタンは
  // 画面上でのみ見せる（保存画像には含めない）
  function renderResults(submitted) {
    const list = $("result-list");
    if (!list) return;

    list.innerHTML = "";

    submitted.forEach((item, index) => {
      const row = document.createElement("div");
      row.className = "result-row";

      const pairText =
        `${String(item.first.id).padStart(2, "0")} / ` +
        `${String(item.second.id).padStart(2, "0")}`;

      const points =
        (item.pairCorrect ? 1 : 0) +
        (item.composerCorrect ? 1 : 0);

      const mark = (correct) => (correct ? "○" : "×");

      const correctLine = (track) =>
        `${String(track.id).padStart(2, "0")} — ` +
        `${escapeHtml(track.title)}（${escapeHtml(track.composer)}）`;

      row.innerHTML = `
        <div class="result-row-top">
          <span class="result-pair">
            PAIR ${String(index + 1).padStart(2, "0")}
            　${pairText}<span class="capture-only">　${mark(item.pairCorrect)}</span>
          </span>
          <span class="result-points no-capture">
            ${points}点
          </span>
        </div>

        <div class="result-answer-name">
          あなたの回答：${escapeHtml(item.answer.composer.trim() || "（未入力）")}<span class="capture-only">　${mark(item.composerCorrect)}</span>
        </div>

        <div class="result-correct no-capture">
          <div class="result-correct-label">
            ペア ${mark(item.pairCorrect)}　作曲者名 ${mark(item.composerCorrect)}
          </div>
          <div class="result-tracks">
            ${correctLine(item.first)}<br>
            ${correctLine(item.second)}
          </div>
        </div>

        <div class="result-play no-capture"></div>
      `;

      // 結果画面でもう一度聴ける再生ボタン
      const playArea = row.querySelector(".result-play");

      [item.first, item.second].forEach((track) => {
        const button = document.createElement("button");
        button.className = "result-play-button";
        button.type = "button";

        button.innerHTML = `
          <span class="track-number">
            ${String(track.id).padStart(2, "0")}
          </span>
          <span class="track-state">PLAY</span>
        `;

        button.setAttribute(
          "aria-label",
          `楽曲 ${track.id} を再生`
        );

        button.addEventListener("click", () =>
          playTrack(track, button, "save-message")
        );

        playArea.appendChild(button);
      });

      list.appendChild(row);
    });
  }

  // HTMLとして危険な文字を無害化
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  // スタートボタン
  const startButton = $("start-button");

  if (startButton) {
    startButton.addEventListener("click", () => {
      resetGame();
      showScreen("game-screen");
    });
  }

  // リセットボタン
  const resetButton = $("reset-button");

  if (resetButton) {
    resetButton.addEventListener("click", resetGame);
  }

  // 解答ボタン
  const submitButton = $("submit-button");

  if (submitButton) {
    submitButton.addEventListener("click", evaluate);
  }

  // 結果画像の保存
  const saveButton = $("save-button");

  if (saveButton) {
    saveButton.addEventListener("click", async () => {

      const message = $("save-message");

      if (!window.html2canvas) {
        if (message) {
          message.textContent =
            "画像保存ライブラリを読み込めませんでした。ページを再読み込みしてください。";
        }
        return;
      }

      saveButton.disabled = true;

      if (message) {
        message.textContent = "画像を作成しています…";
      }

      try {
        const canvas = await html2canvas(
          $("result-capture"),
          {
            backgroundColor: "#ffffff",
            scale: 2,
            useCORS: true,
            // 保存画像には得点と自分の回答だけを入れる
            // （正解・○×・再生ボタンは画面上のみ）
            ignoreElements: (element) =>
              element.classList &&
              element.classList.contains("no-capture"),
            // 保存画像でのみ○×を表示する（画面上は既存の正誤表示があるため隠す）
            onclone: (clonedDocument) => {
              clonedDocument
                .querySelectorAll(".capture-only")
                .forEach((element) => {
                  element.style.display = "inline";
                });
            }
          }
        );

        const blob = await new Promise((resolve) =>
          canvas.toBlob(resolve, "image/png")
        );

        if (!blob) {
          throw new Error("画像データを作成できませんでした");
        }

        const file = new File(
          [blob],
          "composer-pairs-result.png",
          { type: "image/png" }
        );

        // スマホでは download 属性が効かないことがあるため共有メニューから保存し、
        // パソコンではそのまま画像をダウンロードする
        const isMobile =
          /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
          (window.matchMedia &&
            window.matchMedia("(pointer: coarse)").matches &&
            navigator.maxTouchPoints > 0);

        if (
          isMobile &&
          navigator.canShare &&
          navigator.canShare({ files: [file] })
        ) {
          try {
            await navigator.share({
              files: [file],
              title: "COMPOSER QUIZ RESULT"
            });

            if (message) {
              message.textContent =
                "共有メニューで「画像を保存」を選ぶと写真に保存できます。主催者にDMで送ってください。";
            }

            return;
          } catch (shareError) {
            if (shareError.name === "AbortError") {
              if (message) {
                message.textContent =
                  "保存をキャンセルしました。もう一度お試しください。";
              }

              return;
            }
            // 共有が使えない場合は下のダウンロード／表示にフォールバック
          }
        }

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.download = "composer-pairs-result.png";
        link.href = url;

        link.click();

        setTimeout(() => URL.revokeObjectURL(url), 10000);

        if (message) {
          message.textContent =
            "結果画像を保存しました。保存できない場合は、開いた画像を長押しして保存してください。";
        }

      } catch (error) {
        console.error("結果画像の保存に失敗しました:", error);

        if (message) {
          message.textContent =
            "画像を保存できませんでした。ブラウザの設定をご確認ください。";
        }

      } finally {
        saveButton.disabled = false;
      }
    });
  }

  // 楽曲データが16曲あるか確認
  if (tracks.length !== 16) {

    if (startButton) {
      startButton.disabled = true;
    }

    const rulesScreen = $("rules-screen");

    if (rulesScreen) {
      rulesScreen.insertAdjacentHTML(
        "beforeend",
        '<p class="form-message">data.js に16曲のデータを設定してください。</p>'
      );
    }
  }

  // 初期化
  buildTrackButtons();
  renderPairRows();

})();
