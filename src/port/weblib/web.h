/* Internal definitions of the browser implementation of XTrackCAD's wlib.
 *
 * Structure and behaviour follow app/wlib/gtklib of XTrackCAD
 * (Copyright (C) Dave Bullis, Martin Fischer, Adam Richards and others).
 * Web port Copyright (C) 2026 Uncommon Models.
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * Model
 *   The C side owns all state the application can query (geometry, values, list contents).
 *   The page (assets/js/xtc/ui.js) owns the DOM and is told what to show through the
 *   imported web*() functions below; objects are identified by their C address.
 *   User input is queued in the page and pulled by webNextEvent(), the only place where the
 *   program is suspended. A modal dialog is a nested webLoop(), exactly like a nested
 *   gtk_main(), so the page never calls into running C code.
 */
#ifndef WEB_H
#define WEB_H
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdbool.h>
#include <math.h>
#include "wlib.h"
#include "xtrkcad-config.h"

#ifndef TRUE
#define TRUE 1
#define FALSE 0
#endif
#define BORDERSIZE (4)

typedef enum {
	W_MAIN, W_POPUP,
	B_BUTTON, B_TEXT, B_LIST, B_DROPLIST, B_RADIO, B_TOGGLE, B_DRAW, B_MENU,
	B_MULTITEXT, B_MESSAGE, B_LINES, B_MENUITEM, B_BOX, B_BITMAP, B_STATUS
} wType_e;

#define WOBJ_COMMON \
		wType_e type; \
		wControl_p next; \
		wControl_p synonym; \
		wWin_p parent; \
		wWinPix_t origX, origY; \
		wWinPix_t realX, realY; \
		wWinPix_t labelW; \
		wWinPix_t w, h; \
		long option; \
		char * labelStr; \
		char * helpStr; \
		bool hasLabel; \
		void * data;

struct wControl_t { WOBJ_COMMON };

struct wWin_t {
	WOBJ_COMMON
	wWinPix_t lastX, lastY;
	wControl_p first, last;
	wWinCallBack_p winProc;
	wBool_t shown;
	char * nameStr;
	int modalLevel;
};

struct wButton_t {
	WOBJ_COMMON
	wButtonCallBack_p action;
	int busy;
};

struct wDraw_t {
	WOBJ_COMMON
	void * context;
	wDrawActionCallBack_p action;
	wDrawRedrawCallBack_p redraw;
	double dpi;
	wWinPix_t lastX, lastY;
	wBool_t bTempMode;
};

#define ICON_BITMAP (1)
#define ICON_FILE (2)
struct wIcon_t {
	int kind;
	wWinPix_t w, h;
	wDrawColor color;
	const unsigned char * bits;	/* ICON_BITMAP: xbm data, ICON_FILE: file name */
};

/* events: layout is mirrored in library_wlib.js */
typedef enum {
	EV_NONE = 0, EV_BUTTON, EV_CHOICE, EV_STRING_CHANGED, EV_STRING_DONE, EV_STRING_ENTER,
	EV_LIST, EV_MENU, EV_MOUSE, EV_KEY, EV_MODKEY, EV_WIN_CLOSE, EV_WIN_RESIZE, EV_ALARM,
	EV_COLOR, EV_RESULT, EV_FONT, EV_WIN_MOVED
} webEventType_e;
typedef struct {
	int type;
	void * target;
	int code;
	int code2;
	int mods;
	int strLen;		/* bytes needed for the string, incl. NUL; 0 = none */
	double x, y;
	char * str;		/* filled in by webGetEvent(), valid until the next event */
} webEvent_t;

/* wcore.c */
extern wWin_p webMainW;
extern wDrawColor wDrawColorWhite, wDrawColorBlack;
void * webAlloc( wWin_p parent, wType_e type, wWinPix_t x, wWinPix_t y, const char * label, const char * help, int size, void * data );
void webComputePos( wControl_p b );
void webPlace( wControl_p b );	/* position it, draw its label, add it to its window */
void webLoop( void );
void webQuitLoop( void );
char * webWaitResult( int * code );	/* nested loop until EV_RESULT */
const char * webHelpText( const char * help );
/* wwidgets.c */
void webWidgetEvent( webEvent_t * ev );
void webStringUpdate( void );
void webButtonDoAction( wButton_p b );
/* wmenu.c */
void webMenuEvent( webEvent_t * ev );
/* wdraw.c */
void webDrawEvent( webEvent_t * ev );
bool webAccelKey( webEvent_t * ev, bool run );
const char * webIconUrl( wIcon_p icon );	/* "file|w|h" or a data: spec */

/* ---- implemented in library_wlib.js ---- */
int webNextEvent( webEvent_t * ev, int block );	/* suspends; 0 = nothing pending */
void webEventStr( char * buf, int len );
int webSleep( int ms );				/* suspends */
void webAlarm( int ms );
void webStatus( const char * msg );
void webExit( int rc );
void webBeep( void );
void webDisplaySize( int * w, int * h );

void webWinCreate( void * win, int main, const char * title, const char * name, int resizable, int hasMenu );
void webWinShow( void * win, int show, int w, int h, int center, const char * pos );
void webWinSize( void * win, int w, int h );
void webWinClient( void * win, int * w, int * h );
void webWinTitle( void * win, const char * title );
void webWinEnable( void * win, int enable );
void webWinBusy( void * win, int busy );

double webTextWidth( const char * str, int style );	/* UI font; style 0 normal, 1 large, 2 small */
void webCtlCreate( void * c, void * win, const char * kind, const char * text, int flags, int w, int h );
void webCtlPos( void * c, int x, int y );
void webCtlSize( void * c, int w, int h );
void webCtlShow( void * c, int show );
void webCtlEnable( void * c, int enable );
void webCtlText( void * c, const char * text );
void webCtlLabel( void * c, const char * text, int x, int y );
void webCtlTip( void * c, const char * text );
void webCtlHilite( void * c, int on );
void webCtlFocus( void * c );
void webCtlBalloon( void * c, int dx, int dy, const char * text );
void webCtlIcon( void * c, const char * icon );
void webCtlPressed( void * c, int on );
void webCtlLines( void * win, int x0, int y0, int x1, int y1, int width );
int  webCtlGetText( void * c, char * buf, int len );	/* returns full length */
void webCtlSetText( void * c, const char * text, int append, int top );
void webChoiceItem( void * c, int inx, const char * label, const char * icon, int w );
void webChoiceSet( void * c, long value );
void webColorSet( void * c, long rgb );

void webListColumns( void * c, const char * titles, const char * widths );
void webListRow( void * c, int inx, const char * label, const char * icon );
void webListRemove( void * c, int inx );	/* -1: all */
void webListSelect( void * c, int inx, int on );	/* inx -1: all */

void webMenuCreate( void * m, void * parent, const char * kind, const char * label, int accel, int inx );
void webMenuState( void * m, int enable, int checked );	/* -1: unchanged */
void webMenuRemove( void * m );
void webMenuPopup( void * m );

void webNotice( const char * title, const char * msg, const char * b0, const char * b1, const char * b2 );
void webFileDialog( int mode, int opt, const char * title, const char * patterns, const char * dir );
void webFileSaved( const char * path );
void webFontDialog( const char * title, const char * font );
void webHelp( const char * topic );
void webOpenExternal( const char * path );
void webPrintText( const char * title, const char * text );

void webDrawCreate( void * d, void * win, int w, int h, int flags );
void webDrawResize( void * d, int w, int h );
void webDrawDelete( void * d );
void webDrawClear( void * d, int temp );
void webDrawCursor( void * d, int cursor );
void webDrawLine( void * d, int temp, double x0, double y0, double x1, double y1, double width, int dash, long rgb );
void webDrawArc( void * d, int temp, double x, double y, double r, double a0, double a1, int center, double width, int dash, long rgb );
void webDrawCircle( void * d, int temp, double x, double y, double r, long rgb, int transparent );
void webDrawPoly( void * d, int temp, const double * pts, const int * types, int cnt, double width, int dash, long rgb, int fill, int open, int transparent );
void webDrawText( void * d, int temp, double x, double y, double angle, const char * s, const char * font, double px, long rgb, int outline );
void webDrawTextSize( const char * s, const char * font, double px, double * out );	/* w, ascent, descent */
void webDrawBits( void * d, int temp, double x, double y, int w, int h, const unsigned char * bits, long rgb );
void webDrawSave( void * d, int restore );
int  webDrawWritePng( void * d, const char * path );
int  webImageLoad( void * d, const char * path );	/* suspends; 0 = failed */
void webImageShare( void * from, void * to );
void webImageDraw( void * d, int temp, double x, double y, double size, double angle, double alpha );
void webPrintStart( const char * title, double wIn, double hIn, double margin, double dpi );
void webPrintPage( void );
void webPrintClip( double x, double y, double w, double h );
void webPrintEnd( void );
#endif
