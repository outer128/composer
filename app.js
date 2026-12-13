(() => {
  const $ = (id) => document.getElementById(id);
  const screens = ["rules-screen", "game-screen", "result-screen"];
  const state = { answers: Array.from({ length: 8 }, () => ({ a: "", b: "", composer: "" })), currentAudio: null, currentButton: null };

  function showScreen(id) {
    screens.forEach(screen => $(screen).hidden = screen !== id);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function trackById(id) { return window.TRACKS.find(track => track.id === Number(id)); }

  function stopAudio() {
    if (state.currentAudio) {
      state.currentAudio.pause();
      state.currentAudio.currentTime = 0;
      state.currentAudio = null;
    }
    if (state.currentButton) {
      state.currentButton.classList.remove("playing");
      state.currentButton.querySelector(".track-state").textContent = "PLAY";
      state.currentButton = null;
    }
  }

  function buildTrackButtons() {
    const grid = $("track-grid");
    grid.innerHTML = "";
    window.TRACKS.forEach(track => {
      const cell = document.createElement("div");
      cell.className = "track-cell";
      const button = document.createElement("button");
      button.className = "track-button";
      button.type = "button";
      button.innerHTML = `
        <span class="track-number">${String(track.id).padStart(2, "0")}</span>
        <span class="track-state">PLAY</span>
      `;
      button.setAttribute("aria-label", `楽曲 ${track.id} を再生`);
      button.addEventListener("click", () => {
        if (state.currentButton === button) { stopAudio(); return; }
        stopAudio();
        const audio = new Audio(`assets/audio/${track.audio}`);
        state.currentAudio = audio;
        state.currentButton = button;
        button.classList.add("playing");
        button.querySelector(".track-state").textContent = "PLAYING";
        audio.addEventListener("ended", stopAudio);
        audio.addEventListener("error", () => {
          stopAudio();
          $("game-message").textContent = `音声ファイルを読み込めません：${track.audio}`;
        }, { once: true });
        audio.play().catch(() => {
          stopAudio();
          $("game-message").textContent = `音声ファイルを確認してください：${track.audio}`;
        });
      });
      cell.appendChild(button);
      grid.appendChild(cell);
    });
  }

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
    for (let n = 1; n <= 16; n++) {
      const value = String(n);
      const disabled = used.has(value) && selected !== value;
      html += `<option value="${value}" ${selected === value ? "selected" : ""} ${disabled ? "disabled" : ""}>${String(n).padStart(2, "0")}</option>`;
    }
    return html;
  }

  function renderPairRows() {
    const container = $("pair-rows");
    container.innerHTML = "";
    state.answers.forEach((answer, index) => {
      const row = document.createElement("div");
      row.className = "pair-row";
      row.innerHTML = `
        <div class="pair-selects">
          <span class="pair-label">${String(index + 1).padStart(2, "0")}</span>
          <select aria-label="ペア${index + 1}の1曲目">${optionMarkup(answer.a, index, "a")}</select>
          <span class="pair-separator">+</span>
          <select aria-label="ペア${index + 1}の2曲目">${optionMarkup(answer.b, index, "b")}</select>
        </div>
        <input class="composer-input" type="text" maxlength="80" placeholder="作曲者名を入力（任意）" aria-label="ペア${index + 1}の作曲者名">
      `;
      const selects = row.querySelectorAll("select");
      const composerInput = row.querySelector("input");
      selects[0].addEventListener("change", event => {
        answer.a = event.target.value;
        renderPairRows();
        updateSubmitState();
      });
      selects[1].addEventListener("change", event => {
        answer.b = event.target.value;
        renderPairRows();
        updateSubmitState();
      });
      composerInput.value = answer.composer;
      composerInput.addEventListener("input", event => { answer.composer = event.target.value; });
      container.appendChild(row);
    });
    updateSubmitState();
  }

  function updateSubmitState() {
    const complete = state.answers.every(answer => answer.a && answer.b && answer.a !== answer.b);
    $("submit-button").disabled = !complete;
  }

  function resetGame() {
    stopAudio();
    state.answers = Array.from({ length: 8 }, () => ({ a: "", b: "", composer: "" }));
    $("game-message").textContent = "";
    renderPairRows();
  }

  function normalize(value) {
    return String(value || "").normalize("NFKC").trim().replace(/\s+/g, "").toLowerCase();
  }

  function evaluate() {
    stopAudio();
    let score = 0;
    const submitted = state.answers.map(answer => {
      const first = trackById(answer.a);
      const second = trackById(answer.b);
      const pairCorrect = first.composer === second.composer;
      const composerCorrect = pairCorrect && normalize(answer.composer) === normalize(first.composer);
      if (pairCorrect) score += 1;
      if (composerCorrect) score += 1;
      return { answer, first, second, pairCorrect, composerCorrect };
    });
    $("score-value").textContent = String(score).padStart(2, "0");
    renderResults(submitted);
    showScreen("result-screen");
  }

  function renderResults(submitted) {
    const list = $("result-list");
    list.innerHTML = "";

    // 正解ペアは作曲者ごとにまとめて表示
    const composers = new Map();
    window.TRACKS.forEach(track => {
      if (!composers.has(track.composer)) composers.set(track.composer, []);
      composers.get(track.composer).push(track);
    });

    [...composers.entries()].forEach(([composer, tracks], index) => {
      const row = document.createElement("div");
      row.className = "result-row";

      const pairText = tracks.map(track =>
        String(track.id).padStart(2, "0")
      ).join(" / ");

      row.innerHTML = `
        <div class="result-row-top">
          <span class="result-pair">${String(index + 1).padStart(2, "0")}　${pairText}</span>
        </div>
        <div class="result-composer">${escapeHtml(composer)}</div>
        <div class="result-tracks">
          ${tracks.map(track =>
            `${String(track.id).padStart(2, "0")} — ${escapeHtml(track.title)}`
          ).join("<br>")}
        </div>
      `;

      list.appendChild(row);
    });

    // 自分が入力した作曲者名だけを表示
    const typedAnswers = submitted
      .map((item, index) => ({
        index: index + 1,
        first: item.first,
        second: item.second,
        composer: item.answer.composer.trim()
      }))
      .filter(item => item.composer !== "");

    if (typedAnswers.length > 0) {
      const answerSection = document.createElement("div");
      answerSection.className = "result-user-answers";

      answerSection.innerHTML = typedAnswers.map(item => `
        <div class="result-user-answer">
          <span class="result-pair">
            PAIR ${String(item.index).padStart(2, "0")}
         　  ${String(item.first.id).padStart(2, "0")} / ${String(item.second.id).padStart(2, "0")}
          </span>
          <div>あなたの回答：${escapeHtml(item.composer)}</div>
        </div>
      `).join("");

      list.appendChild(answerSection);
    }
  }


  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  $("start-button").addEventListener("click", () => {
    resetGame();
    showScreen("game-screen");
  });
  $("reset-button").addEventListener("click", resetGame);
  $("submit-button").addEventListener("click", evaluate);
  $("save-button").addEventListener("click", async () => {
    const button = $("save-button");
    const message = $("save-message");
    if (!window.html2canvas) {
      message.textContent = "画像保存ライブラリを読み込めませんでした。ページを再読み込みしてください。";
      return;
    }
    button.disabled = true;
    message.textContent = "画像を作成しています…";
    try {
      const canvas = await html2canvas($("result-capture"), { backgroundColor: "#ffffff", scale: 2, useCORS: true });
      const link = document.createElement("a");
      link.download = "composer-pairs-result.png";
      link.href = canvas.toDataURL("image/png");
      link.click();
      message.textContent = "結果画像を保存しました。主催者にDMで送ってください。";
    } catch (error) {
      message.textContent = "画像を保存できませんでした。ブラウザの設定をご確認ください。";
    } finally {
      button.disabled = false;
    }
  });

  if (!Array.isArray(window.TRACKS) || window.TRACKS.length !== 16) {
    $("start-button").disabled = true;
    $("rules-screen").insertAdjacentHTML("beforeend", '<p class="form-message">data.js に16曲のデータを設定してください。</p>');
  }
  buildTrackButtons();
  renderPairRows();
})();
