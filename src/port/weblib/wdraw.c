/* Drawing areas, colours, fonts, icons and printing.
 * Based on app/wlib/gtklib (gtkdraw-cairo.c, color.c, font.c, bitmap.c, print.c) of XTrackCAD.
 * SPDX-License-Identifier: GPL-2.0-or-later */
#include "web.h"

wBool_t wDrawDoTempDraw = TRUE;
wDrawColor wDrawColorWhite, wDrawColorBlack;
static struct wDraw_t printD;		/* stands for the page being printed */
#define PRINTING(D) ( (D) == &printD )
#define FLIPY(D,Y) ( PRINTING(D) ? (Y) : ( (D)->h - 1 ) - (Y) )
#define TEMP(O) ( ( (O) & wDrawOptTemp ) != 0 )

/* ---------------------------------------------------------------- colours */

static long * colors;
static int colorCnt, colorMax;

static int addColor( long rgb )
{
	if ( colorCnt >= colorMax ) { colors = realloc( colors, ( colorMax += 64 ) * sizeof *colors ); }
	colors[colorCnt] = rgb;
	return colorCnt++;
}
static void initColors( void )
{
	if ( colorCnt == 0 ) {
		addColor( 0xFFFFFF );
		addColor( 0x000000 );
	}
}
wDrawColor wDrawFindColor( long rgb )
{
	initColors();
	rgb &= 0xFFFFFF;
	for ( int i = 0; i < colorCnt; i++ ) {
		if ( colors[i] == rgb ) { return i; }
	}
	return addColor( rgb );
}
long wDrawGetRGB( wDrawColor c )
{
	initColors();
	return c >= 0 && c < colorCnt ? colors[c] : 0;
}
wDrawColor wDrawColorGray( int percent )
{
	int n = percent * 17 / 100;
	if ( n <= 0 ) { return wDrawColorBlack; }
	if ( n >= 16 ) { return wDrawColorWhite; }
	n = n * 256 / 16;
	return wDrawFindColor( wRGB( n, n, n ) );
}

/* ---------------------------------------------------------------- icons */

wIcon_p wIconCreateBitMap( wWinPix_t w, wWinPix_t h, const char * bits, wDrawColor color )
{
	wIcon_p ip = calloc( 1, sizeof *ip );
	int n = ( ( w + 7 ) / 8 ) * h;
	ip->kind = ICON_BITMAP;
	ip->w = w;
	ip->h = h;
	ip->color = color;
	ip->bits = memcpy( malloc( n ), bits, n );
	return ip;
}
/* pm is "XICN|file|w|h", see gen_icons.py */
wIcon_p wIconCreatePixMap( const wIconBitMap_t pm )
{
	wIcon_p ip = calloc( 1, sizeof *ip );
	char name[80];
	int w = 16, h = 16;
	ip->kind = ICON_FILE;
	if ( sscanf( (const char *)pm, "XICN|%79[^|]|%d|%d", name, &w, &h ) != 3 ) { strcpy( name, "zero.png" ); }
	ip->w = w;
	ip->h = h;
	ip->bits = (const unsigned char *)strdup( name );
	return ip;
}
void wIconSetColor( wIcon_p ip, wDrawColor color ) { ip->color = color; }

const char * webIconUrl( wIcon_p ip )
{
	static char * buf;
	if ( ip->kind == ICON_FILE ) {
		buf = realloc( buf, 128 );
		sprintf( buf, "file|%ld|%ld|%s", ip->w, ip->h, ip->bits );
	} else {
		int n = ( ( ip->w + 7 ) / 8 ) * ip->h;
		buf = realloc( buf, 64 + n * 2 );
		char * cp = buf + sprintf( buf, "bits|%ld|%ld|%06lx|", ip->w, ip->h, wDrawGetRGB( ip->color ) );
		for ( int i = 0; i < n; i++ ) { cp += sprintf( cp, "%02x", ip->bits[i] ); }
	}
	return buf;
}

/* ---------------------------------------------------------------- fonts */

struct wFont_t { char css[80]; };	/* "italic bold|family" */
static struct wFont_t standardFonts[2][2][2];
static struct wFont_t curFont;
static double fontSize = 18;

void wInitializeFonts( void )
{
	if ( curFont.css[0] ) { return; }
	for ( int f = 0; f < 2; f++ ) for ( int b = 0; b < 2; b++ ) for ( int i = 0; i < 2; i++ ) {
		sprintf( standardFonts[f][b][i].css, "%s %s|%s", i ? "italic" : "", b ? "bold" : "", f == 0 ? "times" : "helvetica" );
	}
	const char * name = wPrefGetString( "font", "webname" );
	snprintf( curFont.css, sizeof curFont.css, "%s", name && strchr( name, '|' ) ? name : " |helvetica" );
}
wFont_p wStandardFont( int face, wBool_t bold, wBool_t italic )
{
	wInitializeFonts();
	return &standardFonts[face - F_TIMES][bold != 0][italic != 0];
}
void wSelectFont( const char * title )
{
	wInitializeFonts();
	webFontDialog( title, curFont.css );
	char * s = webWaitResult( NULL );
	if ( s && strchr( s, '|' ) ) {
		snprintf( curFont.css, sizeof curFont.css, "%s", s );
		wPrefSetString( "font", "webname", curFont.css );
	}
	free( s );
}
wFontSize_t wSelectedFontSize( void ) { return fontSize; }
void wSetSelectedFontSize( wFontSize_t size ) { fontSize = size; }

static const char * fontCss( wFont_p fp )
{
	wInitializeFonts();
	return fp ? fp->css : curFont.css;
}
#define FS2PX( FS ) ( floor( (FS) + 0.5 ) * 96.0 / 72.0 )

/* ---------------------------------------------------------------- drawing areas */

static double screenDpi( void )
{
	double dpi;
	wPrefGetFloat( PREFSECTION, DPISET, &dpi, 96.0 );
	return dpi;
}

wDraw_p wDrawCreate( wWin_p parent, wWinPix_t x, wWinPix_t y, const char * help, long option, wWinPix_t w, wWinPix_t h,
                     void * context, wDrawRedrawCallBack_p redraw, wDrawActionCallBack_p action )
{
	wDraw_p d = webAlloc( parent, B_DRAW, x, y, NULL, help, sizeof *d, NULL );
	d->option = option;
	d->context = context;
	d->redraw = redraw;
	d->action = action;
	d->dpi = screenDpi();
	d->w = w > 0 ? w : 100;
	d->h = h > 0 ? h : 100;
	webComputePos( (wControl_p)d );
	webDrawCreate( d, parent, d->w, d->h, option & BD_NOFOCUS ? 1 : 0 );
	webPlace( (wControl_p)d );
	wDrawClear( d );
	return d;
}
wDraw_p wBitMapCreate( wWinPix_t w, wWinPix_t h, int planes )
{
	wDraw_p d = webAlloc( webMainW, B_DRAW, 0, 0, NULL, NULL, sizeof *d, NULL );
	d->dpi = screenDpi();
	d->w = w;
	d->h = h;
	webDrawCreate( d, NULL, w, h, 0 );
	wDrawClear( d );
	return d;
}
wBool_t wBitMapDelete( wDraw_p d )
{
	webDrawDelete( d );
	free( d );
	return TRUE;
}
wBool_t wBitMapWriteFile( wDraw_p d, const char * path ) { return webDrawWritePng( d, path ); }

void wDrawSetSize( wDraw_p d, wWinPix_t w, wWinPix_t h, void * redraw )
{
	if ( w <= 0 ) { w = 100; }
	if ( h <= 0 ) { h = 100; }
	if ( w == d->w && h == d->h ) { return; }
	d->w = w;
	d->h = h;
	webDrawResize( d, w, h );
	wDrawClear( d );
	if ( !redraw && d->redraw ) { d->redraw( d, d->context, w, h ); }
}
void wDrawGetSize( wDraw_p d, wWinPix_t * w, wWinPix_t * h )
{
	*w = d->w - 2;
	*h = d->h - 2;
}
double wDrawGetDPI( wDraw_p d ) { return d->dpi; }
double wDrawGetMaxRadius( wDraw_p d ) { return PRINTING( d ) ? 10e9 : 1e6; }
void * wDrawGetContext( wDraw_p d ) { return d->context; }
void wDrawSaveImage( wDraw_p d ) { webDrawSave( d, FALSE ); }
void wDrawRestoreImage( wDraw_p d ) { webDrawSave( d, TRUE ); }
void wDrawDelayUpdate( wDraw_p d, wBool_t delay ) { }	/* the browser composes whole frames */
void wDrawClip( wDraw_p d, wDrawPix_t x, wDrawPix_t y, wDrawPix_t w, wDrawPix_t h ) { }
void wSetCursor( wDraw_p d, wCursor_t cursor ) { webDrawCursor( d, cursor ); }

void wDrawClearTemp( wDraw_p d ) { webDrawClear( d, TRUE ); }
void wDrawClear( wDraw_p d )
{
	webDrawClear( d, FALSE );
	webDrawClear( d, TRUE );
}
wBool_t wDrawSetTempMode( wDraw_p d, wBool_t temp )
{
	wBool_t old = d->bTempMode;
	d->bTempMode = temp;
	if ( !old && temp ) { wDrawClearTemp( d ); }
	return old;
}

/* ---------------------------------------------------------------- primitives */

static double lineWidth( wDraw_p d, wDrawWidth width, wDrawColor color )
{
	if ( PRINTING( d ) ) {
		/* negative: points, as gtklib/print.c scales them; otherwise device pixels */
		double min = 0.1 / 72 * d->dpi;
		double w = width < 0 ? -width * 2.0 / 72 * d->dpi / 72 : width;
		return w > min ? w : min;
	}
	double w = width ? abs( width ) : 1;
	return color == wDrawColorWhite ? w + 1 : w;	/* remove ghosts when erasing */
}
#define SKIP( D, COLOR, OPTS ) ( PRINTING( D ) && ( (COLOR) == wDrawColorWhite || TEMP( OPTS ) ) )

void wDrawLine( wDraw_p d, wDrawPix_t x0, wDrawPix_t y0, wDrawPix_t x1, wDrawPix_t y1, wDrawWidth width,
                wDrawLineType_e type, wDrawColor color, wDrawOpts opts )
{
	if ( SKIP( d, color, opts ) ) { return; }
	webDrawLine( d, TEMP( opts ), x0, FLIPY( d, y0 ), x1, FLIPY( d, y1 ), lineWidth( d, width, color ), type, wDrawGetRGB( color ) );
}
void wDrawArc( wDraw_p d, wDrawPix_t x, wDrawPix_t y, wDrawPix_t r, wAngle_t a0, wAngle_t a1, int center,
               wDrawWidth width, wDrawLineType_e type, wDrawColor color, wDrawOpts opts )
{
	if ( SKIP( d, color, opts ) || r < 6.0 / 75.0 ) { return; }
	webDrawArc( d, TEMP( opts ), x, FLIPY( d, y ), r, a0, a1, center, lineWidth( d, width, color ), type, wDrawGetRGB( color ) );
}
void wDrawPoint( wDraw_p d, wDrawPix_t x, wDrawPix_t y, wDrawColor color, wDrawOpts opts )
{
	if ( PRINTING( d ) ) { return; }
	webDrawCircle( d, TEMP( opts ), x, FLIPY( d, y ), 0.75, wDrawGetRGB( color ), FALSE );
}
void wDrawFilledCircle( wDraw_p d, wDrawPix_t x, wDrawPix_t y, wDrawPix_t r, wDrawColor color, wDrawOpts opts )
{
	if ( SKIP( d, color, opts ) ) { return; }
	webDrawCircle( d, TEMP( opts ), x, FLIPY( d, y ), r, wDrawGetRGB( color ), ( opts & wDrawOptTransparent ) != 0 );
}
void wDrawPolygon( wDraw_p d, wDrawPix_t p[][2], wPolyLine_e type[], wIndex_t cnt, wDrawColor color, wDrawWidth width,
                   wDrawLineType_e lt, wDrawOpts opts, int fill, int open )
{
	static double * pts;
	static int max;
	if ( SKIP( d, color, opts ) || cnt <= 0 ) { return; }
	if ( cnt > max ) { pts = realloc( pts, ( max = cnt ) * 2 * sizeof *pts ); }
	for ( int i = 0; i < cnt; i++ ) {
		pts[2 * i] = p[i][0];
		pts[2 * i + 1] = FLIPY( d, p[i][1] );
	}
	webDrawPoly( d, TEMP( opts ), pts, (const int *)type, cnt, lineWidth( d, fill ? 0 : width, color ), fill ? 0 : lt,
	             wDrawGetRGB( color ), fill, open, ( opts & wDrawOptTransparent ) != 0 );
}
void wDrawFilledRectangle( wDraw_p d, wDrawPix_t x, wDrawPix_t y, wDrawPix_t w, wDrawPix_t h, wDrawColor color, wDrawOpts opts )
{
	if ( SKIP( d, color, opts ) ) { return; }
	double y0 = FLIPY( d, y ), y1 = PRINTING( d ) ? y0 + h : y0 - h;
	double pts[8] = { x, y0, x + w, y0, x + w, y1, x, y1 };
	webDrawPoly( d, TEMP( opts ), pts, NULL, 4, 1, 0, wDrawGetRGB( color ), 2, FALSE, ( opts & wDrawOptTransparent ) != 0 );
}
void wDrawString( wDraw_p d, wDrawPix_t x, wDrawPix_t y, wAngle_t a, const char * s, wFont_p fp, wFontSize_t fs,
                  wDrawColor color, wDrawOpts opts )
{
	if ( SKIP( d, color, opts ) || s == NULL ) { return; }
	/* printed text sizes are already in device units */
	webDrawText( d, TEMP( opts ), x, FLIPY( d, y ), a, s, fontCss( fp ), PRINTING( d ) ? fs * d->dpi / 72 : FS2PX( fs ),
	             wDrawGetRGB( color ), ( opts & wDrawOutlineFont ) != 0 );
}
void wDrawGetTextSize( wDrawPix_t * w, wDrawPix_t * h, wDrawPix_t * descent, wDrawPix_t * ascent, wDraw_p d,
                       const char * s, wFont_p fp, wFontSize_t fs )
{
	double m[3];
	webDrawTextSize( s, fontCss( fp ), FS2PX( fs ), m );
	*w = m[0];
	*ascent = m[1];
	*descent = m[2];
	*h = m[1] + m[2];
}

struct wDrawBitMap_t { int w, h, x, y; const unsigned char * bits; };
wDrawBitMap_p wDrawBitMapCreate( wDraw_p d, int w, int h, int x, int y, const unsigned char * bits )
{
	wDrawBitMap_p bm = malloc( sizeof *bm );
	*bm = (struct wDrawBitMap_t){ w, h, x, y, bits };
	return bm;
}
void wDrawBitMap( wDraw_p d, wDrawBitMap_p bm, wDrawPix_t x, wDrawPix_t y, wDrawColor color, wDrawOpts opts )
{
	if ( PRINTING( d ) ) { return; }
	webDrawBits( d, TEMP( opts ), x - bm->x, FLIPY( d, y - bm->y ) - bm->h, bm->w, bm->h, bm->bits, wDrawGetRGB( color ) );
}
void wIconDraw( wDraw_p d, wIcon_p ip, wWinPix_t x, wWinPix_t y )
{
	if ( ip->kind == ICON_BITMAP ) {
		webDrawBits( d, d->bTempMode, x, FLIPY( d, y ) - ip->h, ip->w, ip->h, ip->bits, wDrawGetRGB( ip->color ) );
	}
}

/* ---------------------------------------------------------------- background image */

int wDrawSetBackground( wDraw_p d, char * path, char ** error )
{
	if ( path == NULL ) {
		webImageShare( NULL, d );
		return 1;
	}
	if ( !webImageLoad( d, path ) ) {
		*error = "The file is missing or is not an image the browser can read";
		return -1;
	}
	return 0;
}
void wDrawCloneBackground( wDraw_p from, wDraw_p to ) { webImageShare( from, to ); }
void wDrawShowBackground( wDraw_p d, wWinPix_t x, wWinPix_t y, wWinPix_t size, wAngle_t angle, int screen )
{
	webImageDraw( d, d->bTempMode, x, PRINTING( d ) ? y : d->h - y, size, angle, ( 100.0 - screen ) / 100.0 );
}

/* ---------------------------------------------------------------- input */

static struct { wAccelKey_e key; int mods; wAccelKeyCallBack_p action; void * data; } * accels;
static int accelCnt;

void wAttachAccelKey( wAccelKey_e key, int mods, wAccelKeyCallBack_p action, void * data )
{
	accels = realloc( accels, ( accelCnt + 1 ) * sizeof *accels );
	accels[accelCnt].key = key;
	accels[accelCnt].mods = mods;
	accels[accelCnt].action = action;
	accels[accelCnt++].data = data;
}

static wAccelKey_e keyCode( const char * k )
{
	static const struct { const char * name; wAccelKey_e key; } map[] = {
		{ "Delete", wAccelKey_Del }, { "Insert", wAccelKey_Ins }, { "Home", wAccelKey_Home }, { "End", wAccelKey_End },
		{ "PageUp", wAccelKey_Pgup }, { "PageDown", wAccelKey_Pgdn }, { "ArrowUp", wAccelKey_Up },
		{ "ArrowDown", wAccelKey_Down }, { "ArrowRight", wAccelKey_Right }, { "ArrowLeft", wAccelKey_Left },
		{ "Backspace", wAccelKey_Back }, { "NumpadAdd", wAccelKey_Numpad_Add }, { "NumpadSubtract", wAccelKey_Numpad_Subtract }
	};
	int n;
	for ( int i = 0; i < (int)( sizeof map / sizeof map[0] ); i++ ) {
		if ( strcmp( map[i].name, k ) == 0 ) { return map[i].key; }
	}
	if ( sscanf( k, "F%d", &n ) == 1 && n >= 1 && n <= 12 ) { return wAccelKey_F1 + n - 1; }
	return wAccelKey_None;
}

bool webAccelKey( webEvent_t * ev, bool run )
{
	wAccelKey_e key = ev->str ? keyCode( ev->str ) : wAccelKey_None;
	if ( key == wAccelKey_None ) { return FALSE; }
	for ( int i = 0; i < accelCnt; i++ ) {
		if ( accels[i].key == key && accels[i].mods == ev->mods ) {
			if ( run ) { accels[i].action( key, accels[i].data ); }
			return TRUE;
		}
	}
	return FALSE;
}

void webDrawEvent( webEvent_t * ev )
{
	wDraw_p d = ev->target;
	int action = 0;
	if ( d == NULL || d->action == NULL ) { return; }
	switch ( ev->type ) {
	case EV_MOUSE:
		d->lastX = (wWinPix_t)ev->x;
		d->lastY = ( d->h - 1 ) - (wWinPix_t)ev->y;
		action = ev->code;
		break;
	case EV_MODKEY:
		if ( d->option & BD_MODKEYS ) { action = wActionModKey + ( ev->code << 8 ); }
		break;
	case EV_KEY: {
		const char * k = ev->str ? ev->str : "";
		wAccelKey_e ext = keyCode( k );
		int ch = 0;
		if ( strcmp( k, "Enter" ) == 0 ) {
			if ( ev->mods == WKEY_CTRL || ev->mods == WKEY_ALT ) { ext = wAccelKey_LineFeed; } else { ch = 0x0D; }
		} else if ( strcmp( k, "Escape" ) == 0 ) {
			ch = 0x1B;
		} else if ( strcmp( k, "Tab" ) == 0 ) {
			ch = 0x09;
		} else if ( ext == wAccelKey_Back ) {
			ext = wAccelKey_None;
			ch = 0x08;
		} else if ( ext == wAccelKey_Numpad_Add || ext == wAccelKey_Numpad_Subtract ) {
			ch = ext == wAccelKey_Numpad_Add ? '+' : '-';
			ext = wAccelKey_None;
		} else if ( k[0] && !k[1] ) {
			ch = (unsigned char)k[0];
		} else if ( ( (unsigned char)k[0] & 0xFE ) == 0xC2 && k[1] && !k[2] ) {	/* Latin-1 */
			ch = ( ( (unsigned char)k[0] & 0x03 ) << 6 ) | ( k[1] & 0x3F );
		}
		if ( ext != wAccelKey_None ) {
			action = wActionExtKey + ( (int)ext << 8 );
		} else if ( ch && ( ev->mods & ( WKEY_CTRL | WKEY_ALT ) ) == 0 ) {
			action = wActionText + ( ch << 8 );
		}
		break;
	}
	default:
		break;
	}
	if ( action ) { d->action( d, d->context, action, d->lastX, d->lastY ); }
}

/* ---------------------------------------------------------------- printing */

#define PRINT_DPI (600.0)
static double paperW = 8.5, paperH = 11.0, margin = 0.4;

static void loadPaper( void )
{
	const char * s = wPrefGetString( "print", "webpaper" );
	double w, h, m;
	if ( s && sscanf( s, "%lf %lf %lf", &w, &h, &m ) == 3 && w > 1 && h > 1 && m >= 0 ) {
		paperW = w;
		paperH = h;
		margin = m;
	}
}
wBool_t wPrintInit( void ) { return TRUE; }
void wPrintSetup( wPrintSetupCallBack_p callback )
{
	char cur[60];
	loadPaper();
	sprintf( cur, "%g %g %g", paperW, paperH, margin );
	webFontDialog( "@print", cur );
	char * s = webWaitResult( NULL );
	if ( s && *s ) {
		wPrefSetString( "print", "webpaper", s );
		loadPaper();
	}
	if ( callback ) { callback( s && *s ); }
	free( s );
}
void wPrintGetMargins( double * t, double * r, double * b, double * l )
{
	loadPaper();
	if ( t ) { *t = margin; }
	if ( r ) { *r = margin; }
	if ( b ) { *b = margin; }
	if ( l ) { *l = margin; }
}
void wPrintGetPageSize( double * w, double * h )
{
	loadPaper();
	*w = paperW;
	*h = paperH;
}
const char * wPrintGetName( void ) { return "Browser"; }
wBool_t wPrintDocStart( const char * title, int pages, int * copies )
{
	loadPaper();
	printD.dpi = PRINT_DPI;
	if ( copies ) { *copies = 1; }
	webPrintStart( title, paperW, paperH, margin, PRINT_DPI );
	return TRUE;
}
wDraw_p wPrintPageStart( void )
{
	webPrintPage();
	return &printD;
}
wBool_t wPrintPageEnd( wDraw_p d ) { return TRUE; }
void wPrintDocEnd( void ) { webPrintEnd(); }
wBool_t wPrintQuit( void ) { return FALSE; }
void wPrintClip( wDrawPix_t x, wDrawPix_t y, wDrawPix_t w, wDrawPix_t h ) { webPrintClip( x, y, w, h ); }
