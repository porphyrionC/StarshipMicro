(function () {
  'use strict';
  var path = location.pathname.toLowerCase();
  var audioPattern = /\.(mp3|wav|flac|m4a|aac|oga)$/;
  var videoPattern = /\.(mp4|webm|m3u8|ogv|mov)$/;
  if (!audioPattern.test(path) && !videoPattern.test(path)) return;

  function initialize() {
    var media = document.querySelector('video, audio');
    if (!media || document.getElementById('edge-media-player')) return;
    var audioOnly = audioPattern.test(path);
    var style = document.createElement('style');
    style.textContent = [
      'html,body{width:100%;height:100%;margin:0;overflow:hidden;background:#252525;color:#fff;font-family:"Segoe UI",Arial,sans-serif}',
      '#edge-media-player{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#252525}',
      '#edge-media-player *{box-sizing:border-box}',
      '.edge-media-stage{position:relative;display:flex;align-items:center;justify-content:center;max-width:100%;max-height:100%}',
      '.edge-media-stage video{display:block;flex:none;background:#000}',
      '.edge-media-controls{height:64px;background:rgba(0,0,0,.76);display:flex;align-items:center;color:#fff;user-select:none}',
      '.edge-video .edge-media-controls{position:absolute;z-index:2;left:0;right:0;bottom:0;width:100%;padding:0 19px 0 18px;opacity:1;transition:opacity .18s linear}',
      '.edge-video.edge-controls-hidden .edge-media-controls{opacity:0;pointer-events:none}',
      '.edge-audio .edge-media-stage,.edge-audio .edge-media-controls{width:960px;height:53px}',
      '.edge-audio .edge-media-controls{padding:0 20px;background:#050505}',
      '.edge-control{position:relative;flex:none;width:42px;height:42px;margin:0;border:2px solid #fff;border-radius:50%;background:transparent;color:#fff;padding:0}',
      '.edge-control:hover{background:rgba(255,255,255,.16)}',
      '.edge-play:before{content:"";position:absolute;left:15px;top:10px;border-left:14px solid #fff;border-top:9px solid transparent;border-bottom:9px solid transparent}',
      '.edge-playing .edge-play:before{left:13px;top:10px;width:5px;height:18px;border:0;background:#fff;box-shadow:10px 0 0 #fff}',
      '.edge-time{flex:none;font-size:21px;line-height:1;white-space:nowrap;font-variant-numeric:tabular-nums}',
      '.edge-current,.edge-duration{margin-left:19px}',
      '.edge-seek,.edge-volume{position:relative;height:16px;touch-action:none}',
      '.edge-seek{flex:1;min-width:40px;margin-left:20px}.edge-volume{width:96px;margin-left:20px}',
      '.edge-track{position:absolute;left:0;right:0;top:4px;height:8px;background:#484848}',
      '.edge-fill{position:absolute;left:0;top:0;height:100%;width:0;background:#6531d5}',
      '.edge-thumb{position:absolute;right:-7px;top:-4px;width:14px;height:16px;background:#fff}',
      '.edge-volume .edge-track{background:#fff}.edge-speaker{margin-left:20px}',
      '.edge-video .edge-volume{display:none;position:absolute;z-index:4;bottom:64px;width:48px;height:220px;margin:0;background:rgba(0,0,0,.78)}',
      '.edge-video.edge-volume-open .edge-volume{display:block}',
      '.edge-video .edge-volume .edge-track{left:17px;right:auto;top:15px;bottom:15px;width:14px;height:auto;background:#fff}',
      '.edge-video .edge-volume .edge-fill{left:0;top:auto;bottom:0;width:100%;height:100%;background:#6531d5}',
      '.edge-video .edge-volume .edge-thumb{left:-1px;right:auto;top:-7px;width:16px;height:14px;background:#fff}',
      '.edge-speaker:before{content:"";position:absolute;left:10px;top:14px;width:7px;height:11px;background:#fff}',
      '.edge-speaker:after{content:")))";position:absolute;left:16px;top:7px;font:18px/22px Arial;letter-spacing:-5px}',
      '.edge-muted .edge-speaker:after{content:"x";left:20px;top:7px;font:22px/22px Arial;letter-spacing:0}',
      '.edge-fullscreen{margin-left:20px}.edge-fullscreen:before{content:"";position:absolute;inset:9px;border:2px solid #fff}',
      '.edge-fullscreen:after{content:"";position:absolute;inset:6px;border:5px solid #050505;border-top-color:transparent;border-bottom-color:transparent}',
      '.edge-align{display:none;margin-left:20px}',
      '.edge-align:before{content:"";position:absolute;left:9px;top:11px;width:20px;height:16px;border:2px solid #fff}',
      '.edge-is-fullscreen .edge-align{display:block}',
      '.edge-is-fullscreen .edge-fullscreen:before{inset:7px;border:0;background:linear-gradient(135deg,transparent 44%,#fff 45%,#fff 55%,transparent 56%) 0 0/12px 12px,linear-gradient(225deg,transparent 44%,#fff 45%,#fff 55%,transparent 56%) 100% 0/12px 12px,linear-gradient(45deg,transparent 44%,#fff 45%,#fff 55%,transparent 56%) 0 100%/12px 12px,linear-gradient(315deg,transparent 44%,#fff 45%,#fff 55%,transparent 56%) 100% 100%/12px 12px;background-repeat:no-repeat}',
      '.edge-is-fullscreen .edge-fullscreen:after{display:none}',
      '.edge-is-fullscreen .edge-media-stage{width:100vw!important;height:100vh!important;max-width:none;max-height:none}',
      '.edge-audio video,.edge-audio .edge-fullscreen{display:none}',
      '@media(max-width:1050px){.edge-audio .edge-media-stage,.edge-audio .edge-media-controls{width:calc(100vw - 40px)}}'
    ].join('');
    document.head.appendChild(style);

    media.controls = false;
    var player = document.createElement('div');
    player.id = 'edge-media-player';
    player.className = audioOnly ? 'edge-audio' : 'edge-video';
    var stage = document.createElement('div');
    stage.className = 'edge-media-stage';
    var controls = document.createElement('div');
    controls.className = 'edge-media-controls';
    controls.innerHTML = '<button class="edge-control edge-play" aria-label="播放"></button><span class="edge-time edge-current">0:00:00</span><div class="edge-seek"><div class="edge-track"><div class="edge-fill"><i class="edge-thumb"></i></div></div></div><span class="edge-time edge-duration">0:00:00</span><button class="edge-control edge-speaker" aria-label="音量"></button><div class="edge-volume"><div class="edge-track"><div class="edge-fill"><i class="edge-thumb"></i></div></div></div><button class="edge-control edge-align" aria-label="对齐方式"></button><button class="edge-control edge-fullscreen" aria-label="全屏"></button>';
    media.remove();
    stage.append(media, controls);
    player.appendChild(stage);
    document.body.textContent = '';
    document.body.appendChild(player);

    var play = controls.querySelector('.edge-play'), seek = controls.querySelector('.edge-seek');
    var seekFill = seek.querySelector('.edge-fill'), current = controls.querySelector('.edge-current');
    var duration = controls.querySelector('.edge-duration'), speaker = controls.querySelector('.edge-speaker');
    var volume = controls.querySelector('.edge-volume'), volumeFill = volume.querySelector('.edge-fill');
    var align = controls.querySelector('.edge-align');
    var fullscreen = controls.querySelector('.edge-fullscreen'), hideTimer = 0;
    function fitVideo() {
      if (audioOnly || !media.videoWidth || !media.videoHeight) return;
      var isFullscreen = document.fullscreenElement === player;
      var scale = player.classList.contains('edge-align-fill') && isFullscreen
        ? Math.max(window.innerWidth / media.videoWidth, window.innerHeight / media.videoHeight)
        : Math.min(isFullscreen ? Infinity : 1, window.innerWidth / media.videoWidth, window.innerHeight / media.videoHeight);
      var width = Math.floor(media.videoWidth * scale);
      var height = Math.floor(media.videoHeight * scale);
      media.style.width = width + 'px';
      media.style.height = height + 'px';
      if (!isFullscreen) {
        stage.style.width = width + 'px';
        stage.style.height = height + 'px';
      }
    }
    function format(seconds) {
      seconds = isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
      var h = Math.floor(seconds / 3600), m = Math.floor(seconds % 3600 / 60), s = seconds % 60;
      return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    }
    function update() {
      var length = isFinite(media.duration) ? media.duration : 0;
      current.textContent = format(media.currentTime); duration.textContent = format(length);
      seekFill.style.width = (length ? media.currentTime / length * 100 : 0) + '%';
      if (audioOnly) volumeFill.style.width = ((media.muted ? 0 : media.volume) * 100) + '%';
      else volumeFill.style.height = ((media.muted ? 0 : media.volume) * 100) + '%';
      player.classList.toggle('edge-playing', !media.paused && !media.ended);
      player.classList.toggle('edge-muted', media.muted || media.volume === 0);
    }
    function drag(event, element, callback, vertical) {
      event.preventDefault();
      function set(e) {
        var box = element.getBoundingClientRect();
        var ratio = vertical ? (box.bottom - e.clientY) / box.height : (e.clientX - box.left) / box.width;
        callback(Math.max(0, Math.min(1, ratio)));
      }
      function stop() { window.removeEventListener('pointermove', set); window.removeEventListener('pointerup', stop); }
      set(event); window.addEventListener('pointermove', set); window.addEventListener('pointerup', stop);
    }
    function togglePlay() { media.paused ? media.play() : media.pause(); }
    play.addEventListener('click', togglePlay); media.addEventListener('click', togglePlay);
    speaker.addEventListener('click', function (event) {
      event.stopPropagation();
      if (audioOnly) { media.muted = !media.muted; update(); return; }
      var opening = !player.classList.contains('edge-volume-open');
      player.classList.toggle('edge-volume-open', opening);
      if (opening) volume.style.left = (speaker.offsetLeft + (speaker.offsetWidth - 48) / 2) + 'px';
    });
    seek.addEventListener('pointerdown', function (e) { drag(e, seek, function (ratio) { if (isFinite(media.duration)) media.currentTime = ratio * media.duration; update(); }); });
    volume.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      drag(e, audioOnly ? volume : volume.querySelector('.edge-track'), function (ratio) { media.muted = false; media.volume = ratio; update(); }, !audioOnly);
    });
    document.addEventListener('pointerdown', function (event) {
      if (!audioOnly && !volume.contains(event.target) && event.target !== speaker) player.classList.remove('edge-volume-open');
    });
    align.addEventListener('click', function () { player.classList.toggle('edge-align-fill'); fitVideo(); });
    fullscreen.addEventListener('click', function () { document.fullscreenElement ? document.exitFullscreen() : player.requestFullscreen(); });
    document.addEventListener('fullscreenchange', function () {
      var active = document.fullscreenElement === player;
      player.classList.toggle('edge-is-fullscreen', active);
      fullscreen.setAttribute('aria-label', active ? '退出全屏' : '全屏');
      if (!active) player.classList.remove('edge-align-fill');
      fitVideo();
    });
    media.addEventListener('dblclick', function () { fullscreen.click(); });
    media.addEventListener('loadedmetadata', fitVideo);
    window.addEventListener('resize', fitVideo);
    ['loadedmetadata','durationchange','timeupdate','play','pause','ended','volumechange'].forEach(function (name) { media.addEventListener(name, update); });
    document.addEventListener('keydown', function (e) {
      if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
      else if (e.key === 'ArrowLeft') media.currentTime = Math.max(0, media.currentTime - 5);
      else if (e.key === 'ArrowRight') media.currentTime = Math.min(media.duration || 0, media.currentTime + 5);
    });
    if (!audioOnly) {
      function reveal() { player.classList.remove('edge-controls-hidden'); clearTimeout(hideTimer); if (!media.paused) hideTimer = setTimeout(function () { if (!player.classList.contains('edge-volume-open')) player.classList.add('edge-controls-hidden'); }, 2500); }
      player.addEventListener('mousemove', reveal); media.addEventListener('play', reveal);
    }
    fitVideo();
    update();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
}());
