/* Windows, control geometry, the event loop and notices.
 * Based on app/wlib/gtklib (window.c, control.c, util.c, timer.c, notice.c, main.c) of XTrackCAD.
 * SPDX-License-Identifier: GPL-2.0-or-later */
#include <locale.h>
#include <ctype.h>
#include <time.h>
#include <sys/time.h>
#include "web.h"

wWin_p webMainW;
long debugWindow = 0;
long wDebugFont = 0;
static wControl_p firstWin, lastWin;
static int keyState;
static bool blockEnabled = TRUE;
static wBalloonHelp_t * helpStrings;
static wAlarmCallBack_p alarmFunc;

/* ---------------------------------------------------------------- event loop */

static int loopDepth;

static int webGetEvent( webEvent_t * ev, int block )
{
	static char * strBuf;
	static int strMax;
	memset( ev, 0, sizeof *ev );
	if ( !webNextEvent( ev, block ) ) { return FALSE; }
	if ( ev->strLen > strMax ) {
		strMax = ev->strLen + 256;
		strBuf = realloc( strBuf, strMax );
	}
	if ( ev->strLen > 0 ) {
		webEventStr( strBuf, ev->strLen );
		ev->str = strBuf;
	}
	return TRUE;
}

static char * resultStr;
static int resultCode;

static void winResized( wWin_p win, int w, int h )
{
	if ( win->w == w && win->h == h ) { return; }
	win->w = w;
	win->h = h;
	if ( win->winProc ) { win->winProc( win, wResize_e, NULL, win->data ); }
}

static void savePosSize( wWin_p win )
{
	char buf[40];
	if ( ( win->option & F_RECALLSIZE ) && win != webMainW ) {
		sprintf( buf, "%ld %ld", win->w, win->h - BORDERSIZE );
		wPrefSetString( "gtklib window size", win->nameStr, buf );
	}
}

static void dispatch( webEvent_t * ev )
{
	wWin_p win;
	wControl_p b;
	keyState = ev->mods;
	switch ( ev->type ) {
	case EV_BUTTON: case EV_CHOICE: case EV_STRING_CHANGED: case EV_STRING_DONE:
	case EV_STRING_ENTER: case EV_LIST: case EV_COLOR: case EV_FONT:
		webWidgetEvent( ev );
		break;
	case EV_MENU:
		webStringUpdate();
		webMenuEvent( ev );
		break;
	case EV_MOUSE:
		webDrawEvent( ev );
		break;
	case EV_KEY:	/* target: drawing area with the focus or NULL, code2: window */
		win = (wWin_p)(intptr_t)ev->code2;
		if ( win && ev->str && strcmp( ev->str, "Escape" ) == 0 && ev->mods == 0 ) {
			for ( b = win->first; b; b = b->next ) {
				if ( b->type == B_BUTTON && ( b->option & BB_CANCEL ) ) {
					webButtonDoAction( (wButton_p)b );
					return;
				}
			}
		}
		if ( webAccelKey( ev, TRUE ) ) { break; }
		/* fall through */
	case EV_MODKEY:
		if ( ev->target ) { webDrawEvent( ev ); }
		break;
	case EV_WIN_CLOSE:
		win = ev->target;
		if ( win->winProc ) { win->winProc( win, wClose_e, NULL, win->data ); }
		if ( win != webMainW && win->shown ) { wWinShow( win, FALSE ); }
		break;
	case EV_WIN_RESIZE:
		winResized( ev->target, (int)ev->x, (int)ev->y + BORDERSIZE );
		break;
	case EV_WIN_MOVED:
		win = ev->target;
		if ( ( win->option & F_RECALLPOS ) && ev->str ) {
			wPrefSetString( "gtklib window pos", win->nameStr, ev->str );
		}
		break;
	case EV_ALARM:
		if ( alarmFunc ) { alarmFunc(); }
		break;
	case EV_RESULT:	/* answer of a page-side dialog (notice, file or font selection) */
		free( resultStr );
		resultStr = ev->str ? strdup( ev->str ) : NULL;
		resultCode = ev->code;
		webQuitLoop();
		break;
	default:
		break;
	}
}

/* Closing the tab does not end the program properly, so save changed preferences as we go */
static void savePrefs( void )
{
	extern bool webPrefsDirty;
	static unsigned long last;
	if ( webPrefsDirty && wGetTimer() > last + 2000 ) {
		wPrefFlush( "" );
		last = wGetTimer();
	}
}

void webLoop( void )
{
	int me = ++loopDepth;
	webEvent_t ev;
	while ( loopDepth >= me ) {
		savePrefs();
		if ( webGetEvent( &ev, TRUE ) ) { dispatch( &ev ); }
	}
}

void webQuitLoop( void )
{
	loopDepth--;
}

char * webWaitResult( int * code )
{
	webLoop();
	if ( code ) { *code = resultCode; }
	char * s = resultStr;
	resultStr = NULL;
	return s;
}

void wFlush( void )
{
	webEvent_t ev;
	if ( loopDepth == 0 ) { return; }	/* still starting up */
	while ( webGetEvent( &ev, FALSE ) ) { dispatch( &ev ); }
}

void wPause( long count )
{
	webSleep( count );
}

void wAlarm( long count, wAlarmCallBack_p func )
{
	alarmFunc = func;
	webAlarm( count );
}

unsigned long wGetTimer( void )
{
	static struct timeval start;
	struct timeval tv;
	gettimeofday( &tv, NULL );
	if ( start.tv_sec == 0 ) { start = tv; }
	return ( tv.tv_sec - start.tv_sec + 1 ) * 1000 + tv.tv_usec / 1000;
}

int wGetKeyState( void ) { return keyState; }

/* ---------------------------------------------------------------- objects */

void * webAlloc( wWin_p parent, wType_e type, wWinPix_t x, wWinPix_t y, const char * label,
                 const char * help, int size, void * data )
{
	wControl_p w = calloc( 1, size );
	if ( w == NULL ) { abort(); }
	w->type = type;
	w->parent = parent;
	w->origX = x;
	w->origY = y;
	w->data = data;
	w->helpStr = help ? strdup( help ) : NULL;
	if ( label ) {
		char * cp = w->labelStr = malloc( strlen( label ) + 1 );
		for ( ; *label; label++ ) {
			if ( *label != '&' ) { *cp++ = *label; }
		}
		*cp = 0;
	}
	return w;
}

void webComputePos( wControl_p b )
{
	wWin_p w = b->parent;
	b->realX = b->origX >= 0 ? b->origX : w->lastX + ( -b->origX ) - 1;
	b->realY = b->origY >= 0 ? b->origY + BORDERSIZE : w->lastY + ( -b->origY ) - 1;
}

const char * webHelpText( const char * help )
{
	if ( help && helpStrings ) {
		for ( wBalloonHelp_t * h = helpStrings; h->name; h++ ) {
			if ( strcmp( h->name, help ) == 0 ) { return h->value; }
		}
	}
	return NULL;
}

static void placeLabel( wControl_p b )
{
	if ( b->hasLabel ) {
		webCtlLabel( b, b->labelStr, b->realX - b->labelW, b->realY + b->h / 2 );
	}
}

void webPlace( wControl_p b )
{
	wWin_p win = b->parent;
	const char * tip = webHelpText( b->helpStr );
	b->next = NULL;
	if ( win->first == NULL ) { win->first = b; } else { win->last->next = b; }
	win->last = b;
	win->lastX = b->realX + b->w;
	win->lastY = b->realY + b->h;
	if ( win->option & F_AUTOSIZE ) {
		bool resize = FALSE;
		if ( win->lastX > win->realX ) {
			win->realX = win->lastX;
			win->w = win->realX + win->origX;
			resize = TRUE;
		}
		if ( win->lastY > win->realY ) {
			win->realY = win->lastY;
			win->h = win->realY + win->origY;
			resize = TRUE;
		}
		if ( win->shown && resize ) { webWinSize( win, win->w, win->h - BORDERSIZE ); }
	}
	if ( b->type == B_LINES ) { return; }
	webCtlPos( b, b->realX, b->realY );
	placeLabel( b );
	if ( tip && *tip ) { webCtlTip( b, tip ); }
}

/* ---------------------------------------------------------------- controls in general */

wWinPix_t wLabelWidth( const char * label )
{
	return label ? (wWinPix_t)ceil( webTextWidth( label, 0 ) ) + 8 : 8;
}
wWinPix_t wControlGetWidth( wControl_p b ) { return b->w; }
wWinPix_t wControlGetHeight( wControl_p b ) { return b->h; }
wWinPix_t wControlGetPosX( wControl_p b ) { return b->realX; }
wWinPix_t wControlGetPosY( wControl_p b ) { return b->realY - BORDERSIZE; }
const char * wControlGetHelp( wControl_p b ) { return b->helpStr; }
void wControlSetHelp( wControl_p b, const char * help ) { webCtlTip( b, help ); }
void wControlSetBalloonText( wControl_p b, const char * text ) { webCtlTip( b, text ); }
void wControlSetContext( wControl_p b, void * context ) { b->data = context; }
void wControlSetFocus( wControl_p b ) { webCtlFocus( b ); }
void wControlHilite( wControl_p b, wBool_t on ) { webCtlHilite( b, on ); }
void wControlActive( wControl_p b, wBool_t active ) { webCtlEnable( b, active ); }
void wControlShow( wControl_p b, wBool_t show ) { webCtlShow( b, show ); }

void wControlSetBalloon( wControl_p b, wWinPix_t dx, wWinPix_t dy, const char * msg )
{
	webCtlBalloon( b, dx, dy, msg );
}

void wControlSetPos( wControl_p b, wWinPix_t x, wWinPix_t y )
{
	b->realX = x;
	b->realY = y + BORDERSIZE;
	webCtlPos( b, b->realX, b->realY );
	placeLabel( b );
}

void wControlSetLabel( wControl_p b, const char * label )
{
	free( b->labelStr );
	b->labelStr = strdup( label ? label : "" );
	b->hasLabel = TRUE;
	b->labelW = wLabelWidth( label );
	placeLabel( b );
}

void wControlLinkedSet( wControl_p b1, wControl_p b2 )
{
	b2->synonym = b1->synonym ? b1->synonym : b1;
	b1->synonym = b2;
}

void wControlLinkedActive( wControl_p b, int active )
{
	wControl_p p = b;
	do {
		if ( p->type == B_MENUITEM ) {
			wMenuPushEnable( (wMenuPush_p)p, active );
		} else {
			wControlActive( p, active );
		}
		p = p->synonym;
	} while ( p && p != b );
}

void wSetBalloonHelp( wBalloonHelp_t * help ) { helpStrings = help; }
void wEnableBalloonHelp( int enable ) { }
void wBalloonHelpUpdate( void ) { }

/* ---------------------------------------------------------------- windows */

static wWin_p winCreate( wType_e type, wWinPix_t x, wWinPix_t y, const char * label, const char * name,
                         long option, wWinCallBack_p proc, void * data )
{
	wWin_p w = webAlloc( NULL, type, x, y, NULL, NULL, sizeof *w, data );
	const char * cp;
	int pw, ph;
	w->labelStr = strdup( label ? label : "" );
	w->nameStr = strdup( name ? name : "" );
	w->winProc = proc;
	w->lastY = BORDERSIZE;
	if ( type != W_MAIN && ( option & F_RESIZE ) && ( option & F_RECALLSIZE ) &&
	     ( cp = wPrefGetString( "gtklib window size", w->nameStr ) ) &&
	     sscanf( cp, "%d %d", &pw, &ph ) == 2 && pw > 50 && ph > 50 ) {
		int dw, dh;
		webDisplaySize( &dw, &dh );
		option &= ~F_AUTOSIZE;
		w->origX = pw < dw - 10 ? pw : dw - 10;
		w->origY = ph < dh - 50 ? ph : dh - 50;
	}
	w->option = option;
	if ( option & F_AUTOSIZE ) {
		w->realY = BORDERSIZE;
	} else {
		w->w = w->realX = w->origX;
		w->h = w->realY = w->origY + BORDERSIZE;
	}
	if ( firstWin ) { lastWin->next = (wControl_p)w; } else { firstWin = (wControl_p)w; }
	lastWin = (wControl_p)w;
	webWinCreate( w, type == W_MAIN, w->labelStr, w->nameStr, ( option & F_RESIZE ) != 0, ( option & F_MENUBAR ) != 0 );
	return w;
}

wWin_p wWinMainCreate( const char * name, wWinPix_t x, wWinPix_t y, const char * help,
                       const char * label, const char * nameStr, long option, wWinCallBack_p proc, void * data )
{
	int w, h;
	webMainW = winCreate( W_MAIN, x, y, label, nameStr, option, proc, data );
	webWinClient( webMainW, &w, &h );
	webMainW->w = w;
	webMainW->h = h + BORDERSIZE;
	wDrawColorWhite = wDrawFindColor( 0xFFFFFF );
	wDrawColorBlack = wDrawFindColor( 0x000000 );
	return webMainW;
}

wWin_p wWinPopupCreate( wWin_p parent, wWinPix_t x, wWinPix_t y, const char * help,
                        const char * label, const char * nameStr, long option, wWinCallBack_p proc, void * data )
{
	return winCreate( W_POPUP, x, y, label, nameStr, option, proc, data );
}

static void doModal( wWin_p win0, bool modal )
{
	for ( wWin_p win = (wWin_p)firstWin; win; win = (wWin_p)win->next ) {
		if ( !win->shown || win == win0 ) { continue; }
		if ( modal ) {
			if ( win->modalLevel++ == 0 ) { webWinEnable( win, FALSE ); }
		} else if ( win->modalLevel > 0 && --win->modalLevel == 0 ) {
			webWinEnable( win, TRUE );
		}
	}
	if ( modal ) { webLoop(); } else { webQuitLoop(); }
}

void wWinShow( wWin_p win, unsigned show )
{
	bool block = blockEnabled && ( win->option & F_BLOCK );
	show &= ~DONTGRABFOCUS;
	if ( show ) {
		bool was = win->shown;
		const char * pos = ( win->option & F_RECALLPOS ) ? wPrefGetString( "gtklib window pos", win->nameStr ) : NULL;
		webWinShow( win, TRUE, win->w, win->h - BORDERSIZE, ( win->option & F_CENTER ) != 0, pos );
		if ( was && win->modalLevel > 0 ) { webWinEnable( win, TRUE ); }
		win->shown = TRUE;
		win->modalLevel = 0;
		keyState = 0;
		if ( block && !was ) { doModal( win, TRUE ); }
	} else {
		bool was = win->shown;
		if ( was ) { savePosSize( win ); }
		win->shown = FALSE;
		webWinShow( win, FALSE, 0, 0, 0, NULL );
		if ( was && block ) { doModal( win, FALSE ); }
	}
}

void wWinBlockEnable( wBool_t enabled ) { blockEnabled = enabled; }
wBool_t wWinIsVisible( wWin_p win ) { return win->shown; }
wBool_t wWinIsMaximized( wWin_p win ) { return FALSE; }
void wWinSetTitle( wWin_p win, const char * title )
{
	webWinTitle( win, title );
}
const char * wWinGetTitle( wWin_p win ) { return win->labelStr; }
void wWinSetBusy( wWin_p win, wBool_t busy ) { webWinBusy( win, busy ); }
void wWinClear( wWin_p win, wWinPix_t x, wWinPix_t y, wWinPix_t w, wWinPix_t h ) { }
void wWinTop( wWin_p win ) { }
void wSetGeometry( wWin_p win, wWinPix_t a, wWinPix_t b, wWinPix_t c, wWinPix_t d, wWinPix_t e, wWinPix_t f, double g ) { }

void wWinGetSize( wWin_p win, wWinPix_t * w, wWinPix_t * h )
{
	/* the application keeps a 20 pixel margin on the right of the main window; use it */
	*w = win->w + ( win == webMainW ? 20 : 0 );
	*h = win->h - BORDERSIZE;
}

void wWinSetSize( wWin_p win, wWinPix_t w, wWinPix_t h )
{
	win->w = w;
	win->h = h + BORDERSIZE;
	if ( win != webMainW ) { webWinSize( win, w, h ); }
}

void wWinDoCancel( wWin_p win )
{
	for ( wControl_p b = win->first; b; b = b->next ) {
		if ( b->type == B_BUTTON && ( b->option & BB_CANCEL ) ) { webButtonDoAction( (wButton_p)b ); }
	}
}

int wCreateSplash( char * name, char * version ) { return TRUE; }
int wSetSplashInfo( char * msg )
{
	webStatus( msg );
	webSleep( 0 );		/* let the page show it */
	return TRUE;
}
void wDestroySplash( void ) { webStatus( NULL ); }

/* ---------------------------------------------------------------- notices */

static int notice( const char * title, const char * msg, const char * b0, const char * b1, const char * b2 )
{
	int code;
	wDestroySplash();
	webNotice( title, msg, b0, b1, b2 );
	free( webWaitResult( &code ) );
	return code;
}
wBool_t wNoticeEx( int type, const char * msg, const char * yes, const char * no )
{
	const char * title = type == NT_INFORMATION ? "Information" : type == NT_WARNING ? "Warning" : "Error";
	return notice( title, msg, yes, no, NULL ) == 1;
}
wBool_t wNotice( const char * msg, const char * yes, const char * no )
{
	return wNotice3( msg, yes, no, NULL );
}
/* 1: affirmative, 0: cancel, -1: alternative */
int wNotice3( const char * msg, const char * yes, const char * cancel, const char * alt )
{
	return notice( "Notice", msg, yes, cancel, alt );
}

/* ---------------------------------------------------------------- program */

void wExit( int rc )
{
	for ( wWin_p win = (wWin_p)firstWin; win; win = (wWin_p)win->next ) {
		if ( win->shown ) { savePosSize( win ); }
	}
	wPrefFlush( "" );
	if ( webMainW && webMainW->winProc ) {
		webMainW->winProc( webMainW, wQuit_e, NULL, webMainW->data );
	}
	webExit( rc );
	exit( rc );
}

int main( int argc, char * argv[] )
{
	setlocale( LC_ALL, "C" );
	wWin_p win = wMain( argc, argv );
	if ( win == NULL ) {
		webExit( 1 );
		return 1;
	}
	if ( !win->shown ) { wWinShow( win, TRUE ); }
	webLoop();
	return 0;
}
