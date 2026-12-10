const main = document.querySelector("#main");
const settingsKey = "dino-photo-settings-v1";
const home = new URL("./index.html", location.href);
const displaySeconds = 90;

function readSettings() {
  try {
    return JSON.parse(localStorage.getItem(settingsKey)) ?? {};
  } catch {
    return {};
  }
}

function httpsUrl(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("URL");
  return url;
}

function showMenu() {
  main.innerHTML = '<p>AR恐竜フォトスポット</p><h1>いっしょに撮りたい<br>恐竜をえらぼう！</h1><nav class="grid"></nav>';
  const links = readSettings().dinosaurs;
  if (!Array.isArray(links) || links.length !== 4) {
    main.querySelector("nav").remove();
    main.insertAdjacentHTML("beforeend", "<p>準備中です。スタッフにお声がけください。</p>");
    return;
  }
  const nav = main.querySelector("nav");
  for (const dinosaur of links) {
    const link = document.createElement("a");
    link.href = httpsUrl(dinosaur.url).href;
    link.rel = "noreferrer";
    link.className = "button";
    link.textContent = dinosaur.name;
    nav.append(link);
  }
}

function showSetup() {
  main.innerHTML = '<h1>館内iPadの初期設定</h1><form><div id="fields"></div><label>SupabaseプロジェクトのURL<input name="project" type="url" required placeholder="https://プロジェクトID.supabase.co" autocomplete="off"></label><button>このiPadに保存</button><p role="status"></p></form>';
  const form = main.querySelector("form");
  const existing = readSettings();
  for (let index = 0; index < 4; index++) {
    form.querySelector("#fields").insertAdjacentHTML("beforeend", `<fieldset><legend>恐竜 ${index + 1}</legend><label>表示名<input name="name${index}" maxlength="50" required autocomplete="off"></label><label>LESSAR URL<input name="url${index}" type="url" required autocomplete="off"></label></fieldset>`);
    form.elements.namedItem(`name${index}`).value = existing.dinosaurs?.[index]?.name ?? "";
    form.elements.namedItem(`url${index}`).value = existing.dinosaurs?.[index]?.url ?? "";
  }
  form.elements.project.value = existing.project ?? "";
  form.addEventListener("submit", event => {
    event.preventDefault();
    const values = new FormData(form);
    try {
      const dinosaurs = Array.from({ length: 4 }, (_, index) => {
        const name = values.get(`name${index}`).trim();
        if (!name) throw new Error("name");
        return { name, url: httpsUrl(values.get(`url${index}`)).href };
      });
      const project = httpsUrl(values.get("project")).origin;
      localStorage.setItem(settingsKey, JSON.stringify({ dinosaurs, project }));
      location.replace(home.href);
    } catch {
      form.querySelector("[role=status]").textContent = "表示名とHTTPSのURLを確認してください。";
    }
  });
}

function showQr() {
  const fragment = location.hash.slice(1);
  history.replaceState(null, "", location.pathname);
  main.innerHTML = '<h1>写真を受け取る</h1><p id="instructions">スマートフォンのカメラで読み取ってください。</p><div id="qr" role="img" aria-label="写真を受け取るQRコード"></div><p id="countdown"></p><button type="button">おわる</button>';
  const qr = main.querySelector("#qr");
  const countdown = main.querySelector("#countdown");
  let timer;
  let ended = false;
  function finish() {
    if (ended) return;
    ended = true;
    clearInterval(timer);
    qr.replaceChildren();
    location.replace(home.href);
  }
  main.querySelector("button").addEventListener("click", finish);
  try {
    const url = httpsUrl(decodeURIComponent(fragment));
    if (url.origin !== readSettings().project ||
        !url.pathname.startsWith("/storage/v1/object/sign/dino-photo/") ||
        !url.searchParams.has("token")) throw new Error("photo");
    const code = window.qrcode(0, "M");
    code.addData(url.href);
    code.make();
    qr.innerHTML = code.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
  } catch {
    main.querySelector("#instructions").textContent = "写真の受取コードを表示できませんでした。最初からやり直してください。";
    qr.hidden = true;
  }

  const deadline = Date.now() + displaySeconds * 1000;
  function update() {
    const seconds = Math.ceil((deadline - Date.now()) / 1000);
    if (seconds <= 0) finish();
    else countdown.textContent = `あと ${seconds} 秒で恐竜選択に戻ります`;
  }
  window.addEventListener("pagehide", () => qr.replaceChildren());
  window.addEventListener("pageshow", event => {
    if (event.persisted) finish();
  });
  document.addEventListener("visibilitychange", update);
  timer = setInterval(update, 500);
  update();
}

switch (document.body.dataset.page) {
  case "setup": showSetup(); break;
  case "qr": showQr(); break;
  default: showMenu();
}
