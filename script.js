const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const browseBtn = document.getElementById('browse-btn');
const audio = document.getElementById('audio-player');
const audioStatus = document.getElementById('audio-status');
const speedSlider = document.getElementById('speed-slider');
const speedVal = document.getElementById('speed-val');
const volumeSlider = document.getElementById('volume-slider');
const volumeVal = document.getElementById('volume-val');
const downloadBtn = document.getElementById('download-btn');
const folderExportBtn = document.getElementById('folder-export-btn'); // Le nouveau bouton dossier

const playPauseBtn = document.getElementById('play-pause-btn');
const playIcon = document.getElementById('play-icon');
const progressBar = document.getElementById('progress-bar');
const timeDisplay = document.getElementById('time-display');

// Modal Paramètres
const openSettingsBtn = document.getElementById('open-settings-btn');
const closeSettingsBtn = document.getElementById('close-settings-btn');
const settingsModal = document.getElementById('settings-modal');
const saveColorsBtn = document.getElementById('save-colors-btn');
const resetColorsBtn = document.getElementById('reset-colors-btn');

const colorInputs = {
  '--bg-app': document.getElementById('col-bg-app'),
  '--bg-panel': document.getElementById('col-bg-panel'),
  '--text-primary': document.getElementById('col-text-main'),
  '--text-secondary': document.getElementById('col-text-sec'),
  '--accent-blue': document.getElementById('col-accent-blue'),
  '--accent-teal': document.getElementById('col-accent-teal'),
  '--accent-green': document.getElementById('col-accent-green'),
  '--accent-red': document.getElementById('col-accent-red'),
};

let audioCtx, source, gainNode, mediaElementHasConnected = false;
let currentFile = null;
let originalDuration = 0;

// Presets de thèmes
const themePresets = {
  cyberpunk: { '--bg-app': '#09090b', '--bg-panel': '#18181b', '--text-primary': '#fafafa', '--text-secondary': '#a1a1aa', '--accent-blue': '#f43f5e', '--accent-teal': '#a855f7', '--accent-green': '#10b981', '--accent-red': '#ef4444' },
  midnight: { '--bg-app': '#0f172a', '--bg-panel': '#1e293b', '--text-primary': '#f8fafc', '--text-secondary': '#94a3b8', '--accent-blue': '#3b82f6', '--accent-teal': '#14b8a6', '--accent-green': '#22c55e', '--accent-red': '#ef4444' },
  emerald: { '--bg-app': '#022c22', '--bg-panel': '#064e3b', '--text-primary': '#ecfdf5', '--text-secondary': '#6ee7b7', '--accent-blue': '#34d399', '--accent-teal': '#10b981', '--accent-green': '#059669', '--accent-red': '#f87171' },
  sunset: { '--bg-app': '#2b1118', '--bg-panel': '#3f1622', '--text-primary': '#fff1f2', '--text-secondary': '#fda4af', '--accent-blue': '#f97316', '--accent-teal': '#fbbf24', '--accent-green': '#4ade80', '--accent-red': '#e11d48' }
};

const defaultColors = themePresets.midnight;

function applyColors(colors) {
  for (const [property, value] of Object.entries(colors)) {
    document.documentElement.style.setProperty(property, value);
    if (colorInputs[property]) colorInputs[property].value = value;
  }
}

window.applyThemePreset = function(presetName) {
  if (themePresets[presetName]) applyColors(themePresets[presetName]);
};

function loadSavedColors() {
  const saved = localStorage.getItem('pro_studio_custom_colors');
  if (saved) {
    try { applyColors(JSON.parse(saved)); } catch (e) { applyColors(defaultColors); }
  } else { applyColors(defaultColors); }
}

loadSavedColors();

openSettingsBtn.addEventListener('click', () => settingsModal.classList.add('active'));
closeSettingsBtn.addEventListener('click', () => settingsModal.classList.remove('active'));
settingsModal.addEventListener('click', (e) => { if (e.target === settingsModal) settingsModal.classList.remove('active'); });

for (const [property, input] of Object.entries(colorInputs)) {
  input.addEventListener('input', (e) => { document.documentElement.style.setProperty(property, e.target.value); });
}

saveColorsBtn.addEventListener('click', () => {
  const currentColors = {};
  for (const [property, input] of Object.entries(colorInputs)) currentColors[property] = input.value;
  localStorage.setItem('pro_studio_custom_colors', JSON.stringify(currentColors));
  settingsModal.classList.remove('active');
});

resetColorsBtn.addEventListener('click', () => {
  applyColors(defaultColors);
  localStorage.removeItem('pro_studio_custom_colors');
});

// --- LOGIQUE AUDIO & FICHIERS ---
browseBtn.addEventListener('click', (e) => { e.stopPropagation(); fileInput.click(); });
dropZone.addEventListener('click', () => fileInput.click());

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.style.borderColor = getComputedStyle(document.documentElement).getPropertyValue('--accent-teal').trim();
});

dropZone.addEventListener('dragleave', () => {
  dropZone.style.borderColor = getComputedStyle(document.documentElement).getPropertyValue('--accent-blue').trim();
});

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  const files = e.dataTransfer.files;
  if (files && files.length > 0) handleAudio(files[0]);
});

fileInput.addEventListener('change', (e) => {
  const files = e.target.files;
  if (files && files.length > 0) handleAudio(files[0]);
});

function handleAudio(file) {
  currentFile = file; 
  const fileURL = URL.createObjectURL(file);
  audio.src = fileURL;
  
  audioStatus.textContent = `Fichier chargé : ${file.name}`;
  audioStatus.className = "status-ready";
  
  audio.onloadeddata = () => {
    originalDuration = audio.duration;
    updateSpeed(speedSlider.value);
  };

  setupAudioEffect();
  audio.play();
  updatePlayButtonIcon(true); 
}

function setupAudioEffect() {
  if (mediaElementHasConnected) return;
  
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  source = audioCtx.createMediaElementSource(audio);

  gainNode = audioCtx.createGain();
  gainNode.gain.value = parseFloat(volumeSlider.value);

  audio.preservesPitch = false; 
  audio.mozPreservesPitch = false;
  audio.webkitPreservesPitch = false;

  source.connect(gainNode);
  gainNode.connect(audioCtx.destination);

  mediaElementHasConnected = true;
}

volumeSlider.addEventListener('input', (e) => {
  const vol = parseFloat(e.target.value);
  volumeVal.textContent = Math.round(vol * 100);
  if (gainNode) gainNode.gain.value = vol;
});

window.setSpeed = function(value) {
  speedSlider.value = value;
  updateSpeed(value);
}

speedSlider.addEventListener('input', (e) => { updateSpeed(e.target.value); });

function formatTime(seconds) {
  if (isNaN(seconds) || !isFinite(seconds)) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function updateSpeed(value) {
  const targetSpeed = parseFloat(value);
  audio.playbackRate = targetSpeed;
  speedVal.textContent = targetSpeed.toFixed(2);
  updateTimeDisplay();
}

function updateTimeDisplay() {
  const targetSpeed = parseFloat(speedSlider.value) || 1.0;
  if (!originalDuration && audio.duration) originalDuration = audio.duration;

  const currentDynamicTime = audio.currentTime / targetSpeed;
  const totalDynamicDuration = originalDuration / targetSpeed;
  
  timeDisplay.textContent = `${formatTime(currentDynamicTime)} / ${formatTime(totalDynamicDuration)}`;
  if (originalDuration > 0) progressBar.value = (audio.currentTime / originalDuration) * 100;
}

audio.addEventListener('timeupdate', updateTimeDisplay);

function updatePlayButtonIcon(isPlaying) {
  if (isPlaying) {
    playIcon.innerHTML = '<rect x="6" y="4" width="4" height="16" fill="currentColor"/><rect x="14" y="4" width="4" height="16" fill="currentColor"/>';
  } else {
    playIcon.innerHTML = '<polygon points="5 3 19 12 5 21 5 3" fill="currentColor"/>';
  }
}

playPauseBtn.addEventListener('click', () => {
  if (!currentFile) { alert("Veuillez d'abord charger un fichier audio !"); return; }
  if (audio.paused) { audio.play(); updatePlayButtonIcon(true); } 
  else { audio.pause(); updatePlayButtonIcon(false); }
});

audio.addEventListener('play', () => updatePlayButtonIcon(true));
audio.addEventListener('pause', () => updatePlayButtonIcon(false));

progressBar.addEventListener('input', (e) => {
  if (originalDuration > 0) audio.currentTime = (e.target.value / 100) * originalDuration;
});

// Fonction utilitaire de rendu audio Offline
async function renderAudioBufferToWav() {
  const targetSpeed = parseFloat(speedSlider.value);
  const targetVolume = parseFloat(volumeSlider.value);
  
  const arrayBuffer = await currentFile.arrayBuffer();
  const tempAudioCtx = new AudioContext();
  const audioBuffer = await tempAudioCtx.decodeAudioData(arrayBuffer);
  
  const newDuration = audioBuffer.duration / targetSpeed;
  const sampleRate = audioBuffer.sampleRate;
  
  const offlineCtx = new OfflineAudioContext(audioBuffer.numberOfChannels, sampleRate * newDuration, sampleRate);

  const bufferSource = offlineCtx.createBufferSource();
  bufferSource.buffer = audioBuffer;
  bufferSource.playbackRate.value = targetSpeed; 

  const offlineGain = offlineCtx.createGain();
  offlineGain.gain.value = targetVolume;

  bufferSource.connect(offlineGain);
  offlineGain.connect(offlineCtx.destination);
  bufferSource.start();

  const renderedAudioBuffer = await offlineCtx.startRendering();
  return { blob: bufferToWav(renderedAudioBuffer), speed: targetSpeed };
}

// 1. Bouton de Téléchargement Classique
downloadBtn.addEventListener('click', async () => {
  if (!currentFile) return alert("Veuillez d'abord ajouter un fichier audio !");
  
  const originalText = downloadBtn.innerHTML;
  downloadBtn.textContent = "⚡ Rendu...";
  downloadBtn.disabled = true;

  try {
    const { blob, speed } = await renderAudioBufferToWav();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audio-${speed}x.wav`;
    a.click();
  } catch (error) {
    console.error(error);
    alert("Erreur lors de la génération.");
  } finally {
    downloadBtn.innerHTML = originalText;
    downloadBtn.disabled = false;
  }
});

// 2. Bouton Magique : Envoi direct dans un dossier réel de l'ordinateur !
folderExportBtn.addEventListener('click', async () => {
  if (!currentFile) return alert("Veuillez d'abord ajouter un fichier audio !");

  // Vérifier si le navigateur supporte l'API de sélection de dossier
  if (!window.showDirectoryPicker) {
    alert("Votre navigateur ne supporte pas l'accès direct aux dossiers. Utilisez Google Chrome ou Microsoft Edge sur PC/Mac !");
    return;
  }

  const originalText = folderExportBtn.innerHTML;
  folderExportBtn.innerHTML = `<span>📁 Sélection du dossier...</span>`;
  folderExportBtn.disabled = true;

  try {
    // 1. Ouvre la fenêtre système pour choisir le dossier (ex: ton dossier "Sons Slowed")
    const dirHandle = await window.showDirectoryPicker();
    
    folderExportBtn.innerHTML = `<span>⚡ Écriture dans le dossier...</span>`;

    // 2. Générer le fichier audio final
    const { blob, speed } = await renderAudioBufferToWav();
    const fileName = `audio-${speed}x-modifie.wav`;

    // 3. Créer et écrire le fichier directement DANS le dossier choisi par l'utilisateur !
    const fileHandle = await dirHandle.getFileHandle(fileName, { create: true });
    const writableStream = await fileHandle.createWritable();
    await writableStream.write(blob);
    await writableStream.close();

    alert(`Succès ! Le fichier "${fileName}" a été envoyé et enregistré directement dans le dossier "${dirHandle.name}" !`);

  } catch (error) {
    if (error.name !== 'AbortError') {
      console.error(error);
      alert("Erreur lors de l'enregistrement dans le dossier.");
    }
  } finally {
    folderExportBtn.innerHTML = originalText;
    folderExportBtn.disabled = false;
  }
});

function bufferToWav(buffer) {
  let numOfChan = buffer.numberOfChannels, length = buffer.length * numOfChan * 2 + 44, bufferArr = new ArrayBuffer(length), view = new DataView(bufferArr), channels = [], i, sample, offset = 0, pos = 0;
  function setUint16(data) { view.setUint16(pos, data, true); pos += 2; }
  function setUint32(data) { view.setUint32(pos, data, true); pos += 4; }
  setUint32(0x46464952); setUint32(length - 8); setUint32(0x45564157);
  setUint32(0x20746d66); setUint32(16); setUint16(1); setUint16(numOfChan);
  setUint32(buffer.sampleRate); setUint32(buffer.sampleRate * 2 * numOfChan);
  setUint16(numOfChan * 2); setUint16(16); setUint32(0x61746164); setUint32(length - pos - 4);
  for (i = 0; i < buffer.numberOfChannels; i++) channels.push(buffer.getChannelData(i));
  while (pos < length) {
    for (i = 0; i < numOfChan; i++) {
      sample = Math.max(-1, Math.min(1, channels[i][offset]));
      sample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
      view.setInt16(pos, sample, true); pos += 2;
    }
    offset++;
  }
  return new Blob([bufferArr], { type: 'audio/wav' });
}