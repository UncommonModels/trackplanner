// Glue between port/weblib/*.c and the page's UI object (assets/js/xtc/ui.js), passed as Module.ui.
// Signatures: p = number (pointer, int or double), s = C string (NULL becomes null).
// Copyright (C) 2026 Uncommon Models. SPDX-License-Identifier: GPL-2.0-or-later
var api = {
  webAlarm: 'p', webStatus: 's', webExit: 'p', webBeep: '',
  webWinCreate: 'ppsspp', webWinShow: 'ppppps', webWinSize: 'ppp', webWinTitle: 'ps', webWinEnable: 'pp', webWinBusy: 'pp',
  webTextWidth: 'sp', webCtlCreate: 'ppssppp', webCtlPos: 'ppp', webCtlSize: 'ppp', webCtlShow: 'pp', webCtlEnable: 'pp',
  webCtlText: 'ps', webCtlLabel: 'pspp', webCtlTip: 'ps', webCtlHilite: 'pp', webCtlFocus: 'p', webCtlBalloon: 'ppps',
  webCtlIcon: 'ps', webCtlPressed: 'pp', webCtlLines: 'pppppp', webCtlSetText: 'pspp', webChoiceItem: 'ppssp', webChoiceSet: 'pp',
  webColorSet: 'pp', webListColumns: 'pss', webListRow: 'ppss', webListRemove: 'pp', webListSelect: 'ppp',
  webMenuCreate: 'ppsspp', webMenuState: 'ppp', webMenuRemove: 'p', webMenuPopup: 'p',
  webNotice: 'sssss', webFileDialog: 'ppsss', webFileSaved: 's', webFontDialog: 'ss', webHelp: 's', webOpenExternal: 's', webPrintText: 'ss',
  webDrawCreate: 'ppppp', webDrawResize: 'ppp', webDrawDelete: 'p', webDrawClear: 'pp', webDrawCursor: 'pp',
  webDrawLine: 'ppppppppp', webDrawArc: 'ppppppppppp', webDrawCircle: 'ppppppp', webDrawText: 'ppppps' + 'sppp',
  webDrawSave: 'pp', webDrawWritePng: 'ps', webImageShare: 'pp', webImageDraw: 'pppppp' + 'p',
  webPrintStart: 'spppp', webPrintPage: '', webPrintClip: 'pppp', webPrintEnd: '',
};
var lib = {
  $wstr: (p) => (p ? UTF8ToString(p) : null),
  $wstr__deps: ['$UTF8ToString'],
  $wset: (ptr, v) => { {{{ makeSetValue('ptr', 0, 'v', 'i32') }}} },

  webNextEvent__deps: ['$Asyncify', '$lengthBytesUTF8'],
  webNextEvent__async: true,
  webNextEvent: (ev, block) => Asyncify.handleSleep((wakeUp) => {
    Module.ui.next(block, (e) => {
      if (!e) return wakeUp(0);
      Module.ui.eventStr = e.str ?? null;
      const n = e.str == null ? 0 : lengthBytesUTF8(e.str) + 1;
      const i = [e.type, e.target || 0, e.code || 0, e.code2 || 0, e.mods || 0, n];
      for (let k = 0; k < 6; k++) { const at = ev + 4 * k, v = i[k]; {{{ makeSetValue('at', 0, 'v', 'i32') }}}; }
      const x = e.x || 0, y = e.y || 0;
      {{{ makeSetValue('ev', 24, 'x', 'double') }}};
      {{{ makeSetValue('ev', 32, 'y', 'double') }}};
      wakeUp(1);
    });
  }),
  webEventStr__deps: ['$stringToUTF8'],
  webEventStr: (buf, len) => { stringToUTF8(Module.ui.eventStr, buf, len); },
  webSleep__deps: ['$Asyncify'],
  webSleep__async: true,
  webSleep: (ms) => Asyncify.handleSleep((wakeUp) => { setTimeout(() => wakeUp(0), ms); }),
  webImageLoad__deps: ['$Asyncify', '$wstr'],
  webImageLoad__async: true,
  webImageLoad: (d, path) => {
    path = wstr(path);
    return Asyncify.handleSleep((wakeUp) => { Module.ui.draw.imageLoad(d, path).then((ok) => wakeUp(ok ? 1 : 0)); });
  },

  webDisplaySize__deps: ['$wset'],
  webDisplaySize: (w, h) => { const s = Module.ui.displaySize(); wset(w, s[0]); wset(h, s[1]); },
  webWinClient__deps: ['$wset'],
  webWinClient: (win, w, h) => { const s = Module.ui.winClient(win); wset(w, s[0]); wset(h, s[1]); },
  webCtlGetText__deps: ['$stringToUTF8', '$lengthBytesUTF8'],
  webCtlGetText: (c, buf, len) => {
    const s = Module.ui.ctlGetText(c);
    if (buf) stringToUTF8(s, buf, len);
    return lengthBytesUTF8(s);
  },
  webDrawTextSize__deps: ['$wstr'],
  webDrawTextSize: (s, font, px, out) => {
    const m = Module.ui.draw.textSize(wstr(s) || '', wstr(font), px);
    HEAPF64.set(m, out >> 3);
  },
  webDrawPoly: (d, temp, pts, types, cnt, width, dash, rgb, fill, open, transparent) => {
    Module.ui.draw.poly(d, temp, HEAPF64.subarray(pts >> 3, (pts >> 3) + 2 * cnt),
      types ? HEAP32.subarray(types >> 2, (types >> 2) + cnt) : null, width, dash, rgb, fill, open, transparent);
  },
  webDrawBits: (d, temp, x, y, w, h, bits, rgb) => {
    Module.ui.draw.bits(d, temp, x, y, w, h, HEAPU8.subarray(bits, bits + ((w + 7) >> 3) * h), rgb);
  },
};
// webDrawLine -> Module.ui.draw.line, webPrintPage -> Module.ui.draw.printPage, webCtlPos -> Module.ui.ctlPos
for (var name of Object.keys(api)) {
  var args = [...api[name]].map((_, i) => 'a' + i);
  var method = name.slice(3);
  var target = /^(Draw|Image|Print(?!Text))/.test(method) ? 'ui.draw' : 'ui';
  method = method.replace(/^Draw/, '');
  method = method[0].toLowerCase() + method.slice(1);
  var call = args.map((a, i) => (api[name][i] == 's' ? 'wstr(' + a + ')' : a)).join(', ');
  lib[name] = eval('(' + args.join(', ') + ') => Module.' + target + '.' + method + '(' + call + ')');
  lib[name + '__deps'] = ['$wstr'];
}
addToLibrary(lib);
