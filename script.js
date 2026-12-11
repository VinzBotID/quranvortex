
const API = "https://equran.id/api/v2";

const $ = id => document.getElementById(id);

let surahs = [];
let currentSurah = null;
let currentFilter = "all";
let currentLanguage = localStorage.getItem("vq_language") || "id";
let arabicSize = Number(localStorage.getItem("vq_font")) || 32;
let autoNext = localStorage.getItem("vq_auto") === "true";

const audio = $("audioPlayer");

const translations = {
  id: {
    continue: "Lanjutkan Membaca",
    last: "Terakhir Dibaca",
    list: "Daftar Surah",
    search: "Cari nama surah atau nomor...",
    all: "Semua Surah",
    makkiyah: "Makkiyah",
    madinah: "Madaniyah",
    settings: "Pengaturan",
    language: "Bahasa Antarmuka",
    reading: "Belum ada bacaan",
    readingDesc: "Mulai membaca Al-Qur'an hari ini.",
    quran: "THE HOLY QURAN",
    audio: "Murottal Surah",
    loading: "Memuat...",
    error: "Gagal memuat data. Periksa koneksi internet."
  },
  en: {
    continue: "Continue Reading",
    last: "Last Read",
    list: "Surah List",
    search: "Search surah name or number...",
    all: "All Surahs",
    makkiyah: "Meccan",
    madinah: "Medinan",
    settings: "Settings",
    language: "Interface Language",
    reading: "No reading history",
    readingDesc: "Start reading the Quran today.",
    quran: "THE HOLY QURAN",
    audio: "Surah Recitation",
    loading: "Loading...",
    error: "Failed to load data. Check your internet connection."
  }
};

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2600);
}

async function apiFetch(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("API request failed");
  const json = await response.json();

  if (json.code && json.code !== 200) {
    throw new Error(json.message || "API error");
  }

  return json.data ?? json;
}

function showPage(page) {
  $("homePage").classList.toggle("hidden", page !== "home");
  $("readerPage").classList.toggle("hidden", page !== "reader");
  $("settingsPage").classList.toggle("hidden", page !== "settings");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function applyLanguage() {
  const t = translations[currentLanguage];

  $("continueBtn").innerHTML = `<span>◉</span> ${t.continue}`;
  $("searchInput").placeholder = t.search;
  $("settingsBtn").setAttribute("aria-label", t.settings);

  const filters = document.querySelectorAll(".filter-btn");
  filters[0].textContent = t.all;
  filters[1].textContent = t.makkiyah;
  filters[2].textContent = t.madinah;

  $("languageSelect").value = currentLanguage;
  renderLastRead();
}

function saveLastRead(surah, ayat) {
  const data = {
    nomor: surah.nomor,
    nama: surah.namaLatin,
    ayat: ayat
  };

  localStorage.setItem("vq_last_read", JSON.stringify(data));
  renderLastRead();
}

function getLastRead() {
  try {
    return JSON.parse(localStorage.getItem("vq_last_read"));
  } catch {
    return null;
  }
}

function renderLastRead() {
  const last = getLastRead();
  const el = $("lastRead");
  const t = translations[currentLanguage];

  if (!last) {
    el.className = "last-read empty";
    el.innerHTML = `
      <div class="last-icon">۞</div>
      <div>
        <strong>${t.reading}</strong>
        <p>${t.readingDesc}</p>
      </div>`;
    return;
  }

  el.className = "last-read";
  el.innerHTML = `
    <div class="last-icon">۞</div>
    <div>
      <strong>${escapeHTML(last.nama)}</strong>
      <p>Surah ${last.nomor} · Ayat ${last.ayat}</p>
    </div>
    <span style="margin-left:auto;color:var(--green)">→</span>`;

  el.onclick = () => openSurah(last.nomor, last.ayat);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

async function loadSurahs() {
  try {
    surahs = await apiFetch(`${API}/surat`);
    renderSurahs();
  } catch (error) {
    $("surahGrid").innerHTML = `
      <div class="loading">
        ${translations[currentLanguage].error}
        <br><br>
        <button class="filter-btn" onclick="loadSurahs()">Coba Lagi</button>
      </div>`;
  }
}

function renderSurahs() {
  const keyword = $("searchInput").value.trim().toLowerCase();

  const filtered = surahs.filter(s => {
    const name = (s.namaLatin || "").toLowerCase();
    const arabic = s.nama || "";
    const number = String(s.nomor);
    const place = s.tempatTurun || "";

    const matchesSearch =
      name.includes(keyword) ||
      arabic.includes(keyword) ||
      number.includes(keyword);

    const matchesFilter =
      currentFilter === "all" ||
      place.toLowerCase() === currentFilter.toLowerCase();

    return matchesSearch && matchesFilter;
  });

  if (!filtered.length) {
    $("surahGrid").innerHTML =
      `<div class="loading">Surah tidak ditemukan.</div>`;
    return;
  }

  $("surahGrid").innerHTML = filtered.map(s => `
    <article class="surah-card" onclick="openSurah(${s.nomor})">
      <div class="surah-number"><span>${s.nomor}</span></div>
      <div class="surah-info">
        <strong>${escapeHTML(s.namaLatin)}</strong>
        <small>${s.jumlahAyat} Ayat · ${escapeHTML(s.tempatTurun)}</small>
      </div>
      <div class="surah-arabic">${escapeHTML(s.nama)}</div>
    </article>
  `).join("");
}

async function openSurah(number, startAyat = 1) {
  if (number < 1 || number > 114) return;

  showPage("reader");
  $("readerName").textContent = "Memuat...";
  $("verseList").innerHTML =
    `<div class="loading"><span class="spinner"></span> Memuat ayat...</div>`;

  try {
    currentSurah = await apiFetch(`${API}/surat/${number}`);
    renderReader();

    if (startAyat > 1) {
      setTimeout(() => {
        const target = document.getElementById(`verse-${startAyat}`);
        target?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 200);
    }
  } catch (error) {
    $("verseList").innerHTML =
      `<div class="loading">${translations[currentLanguage].error}
      <br><br><button class="filter-btn" onclick="openSurah(${number})">Coba Lagi</button></div>`;
  }
}

function renderReader() {
  const s = currentSurah;
  if (!s) return;

  $("readerName").textContent = s.namaLatin;
  $("readerMeta").textContent =
    `${s.tempatTurun} · ${s.jumlahAyat} Ayat · Surah ${s.nomor}`;

  $("playFullBtn").textContent = "▶ Putar Surah";

  // Basmalah sudah termasuk ayat pertama Al-Fatihah.
  document.querySelector(".arabic-bismillah").style.display =
    s.nomor === 1 || s.nomor === 9 ? "none" : "block";

  $("verseList").innerHTML = s.ayat.map(a => `
    <article class="verse-card" id="verse-${a.nomorAyat}">
      <div class="verse-top">
        <span class="verse-number">AYAT ${a.nomorAyat}</span>
        <div class="verse-actions">
          <button title="Putar ayat" onclick="playVerse(${a.nomorAyat})">▶</button>
          <button title="Salin ayat" onclick="copyVerse(${a.nomorAyat})">▣</button>
        </div>
      </div>

      <div class="verse-arabic">${escapeHTML(a.teksArab)}</div>

      <div class="verse-latin" style="display:${$("showLatin").checked ? "block" : "none"}">
        ${escapeHTML(a.teksLatin)}
      </div>

      <div class="verse-translation" style="display:${$("showTranslation").checked ? "block" : "none"}">
        <strong>Artinya:</strong> ${escapeHTML(a.teksIndonesia)}
      </div>
    </article>
  `).join("");

  $("prevSurah").disabled = s.nomor <= 1;
  $("nextSurah").disabled = s.nomor >= 114;
  $("prevSurah").style.opacity = s.nomor <= 1 ? ".35" : "1";
  $("nextSurah").style.opacity = s.nomor >= 114 ? ".35" : "1";

  document.documentElement.style.setProperty("--arabic-size", arabicSize + "px");

  saveLastRead(s, 1);
}

function getQari() {
  return $("qariSelect").value;
}

function getAudioUrl(audioData, qari) {
  if (!audioData) return "";
  return audioData[qari] || audioData["05"] || "";
}

function startAudio(url, title, subtitle) {
  if (!url) {
    toast("Audio tidak tersedia.");
    return;
  }

  audio.src = url;
  audio.load();

  $("playerTitle").textContent = title;
  $("playerSubtitle").textContent = subtitle;
  $("bottomPlayer").classList.remove("hidden");

  audio.play().catch(() => toast("Tekan tombol play untuk memulai audio."));
}

$("playFullBtn").addEventListener("click", () => {
  if (!currentSurah) return;

  const url = getAudioUrl(currentSurah.audioFull, getQari());

  startAudio(
    url,
    currentSurah.namaLatin,
    "Murottal · Surah lengkap"
  );
});

function playVerse(number) {
  if (!currentSurah) return;

  const verse = currentSurah.ayat.find(
    a => a.nomorAyat === number
  );

  if (!verse) return;

  const url = getAudioUrl(verse.audio, getQari());

  startAudio(
    url,
    `${currentSurah.namaLatin} · Ayat ${number}`,
    "Murottal per ayat"
  );

  saveLastRead(currentSurah, number);
}

function copyVerse(number) {
  if (!currentSurah) return;

  const verse = currentSurah.ayat.find(
    a => a.nomorAyat === number
  );

  if (!verse) return;

  const text = `${verse.teksArab}\n\n${verse.teksLatin}\n\n${verse.teksIndonesia}\n\n(${currentSurah.namaLatin}: ${number})`;

  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text)
      .then(() => toast("Ayat berhasil disalin."))
      .catch(() => toast("Tidak dapat menyalin ayat."));
  } else {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand("copy");
      toast("Ayat berhasil disalin.");
    } catch {
      toast("Tidak dapat menyalin ayat.");
    }
    area.remove();
  }
}

function updateVerseVisibility() {
  document.querySelectorAll(".verse-latin").forEach(el => {
    el.style.display = $("showLatin").checked ? "block" : "none";
  });

  document.querySelectorAll(".verse-translation").forEach(el => {
    el.style.display = $("showTranslation").checked ? "block" : "none";
  });
}

// Audio otomatis menuju ayat berikutnya.
audio.addEventListener("ended", () => {
  if (!autoNext || !currentSurah) return;

  const match = $("playerTitle").textContent.match(/Ayat (\d+)/);

  if (!match) return;

  const next = Number(match[1]) + 1;

  if (next <= currentSurah.ayat.length) {
    playVerse(next);
  }
});

// Navigasi halaman.
$("homeBtn").addEventListener("click", e => {
  e.preventDefault();
  showPage("home");
});

$("backBtn").addEventListener("click", () => showPage("home"));
$("settingsBtn").addEventListener("click", () => showPage("settings"));
$("settingsBack").addEventListener("click", () => showPage("home"));

$("continueBtn").addEventListener("click", () => {
  const last = getLastRead();

  if (last) openSurah(last.nomor, last.ayat);
  else openSurah(1);
});

$("readerSettingsBtn").addEventListener("click", () => showPage("settings"));

$("prevSurah").addEventListener("click", () => {
  if (currentSurah && currentSurah.nomor > 1) {
    openSurah(currentSurah.nomor - 1);
  }
});

$("nextSurah").addEventListener("click", () => {
  if (currentSurah && currentSurah.nomor < 114) {
    openSurah(currentSurah.nomor + 1);
  }
});

// Pencarian dan filter.
$("searchInput").addEventListener("input", renderSurahs);

document.querySelectorAll(".filter-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    if (!btn.dataset.filter) return;

    currentFilter = btn.dataset.filter;

    document.querySelectorAll(".filter-btn").forEach(b => {
      if (b.dataset.filter) b.classList.remove("active");
    });

    btn.classList.add("active");
    renderSurahs();
  });
});

// Pengaturan bahasa.
$("languageSelect").addEventListener("change", e => {
  currentLanguage = e.target.value;
  localStorage.setItem("vq_language", currentLanguage);
  applyLanguage();
  toast(currentLanguage === "id" ? "Bahasa diubah." : "Language changed.");
});

// Pengaturan ukuran huruf.
function updateFont() {
  $("fontValue").textContent = arabicSize + "px";
  document.documentElement.style.setProperty("--arabic-size", arabicSize + "px");
  localStorage.setItem("vq_font", arabicSize);
}

$("fontUp").addEventListener("click", () => {
  arabicSize = Math.min(52, arabicSize + 2);
  updateFont();
});

$("fontDown").addEventListener("click", () => {
  arabicSize = Math.max(22, arabicSize - 2);
  updateFont();
});

// Audio otomatis.
$("autoNext").checked = autoNext;

$("autoNext").addEventListener("change", e => {
  autoNext = e.target.checked;
  localStorage.setItem("vq_auto", autoNext);
  toast("Pengaturan audio disimpan.");
});

// Tampilkan atau sembunyikan Latin dan terjemahan.
$("showLatin").addEventListener("change", updateVerseVisibility);
$("showTranslation").addEventListener("change", updateVerseVisibility);

// Reset progres.
$("clearProgress").addEventListener("click", () => {
  if (!confirm("Hapus riwayat bacaan terakhir?")) return;

  localStorage.removeItem("vq_last_read");
  renderLastRead();
  toast("Riwayat bacaan dihapus.");
});

// Inisialisasi.
async function init() {
  applyLanguage();
  updateFont();
  loadSurahs();
}

init();
