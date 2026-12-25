/* Buttons, choices, entry fields, lists, texts, messages and decorations.
 * Based on app/wlib/gtklib (button.c, single.c, list.c, droplist.c, treeview.c, text.c,
 * message.c, statusbar.c, boxes.c, lines.c, bitmap.c, color.c) of XTrackCAD.
 * SPDX-License-Identifier: GPL-2.0-or-later */
#include "web.h"

#define BUTTON_H (26)
#define MIN_BUTTON_W (80)
#define ENTRY_H (24)
#define CHOICE_H (20)
#define ROW_H (18)

typedef struct {
	char * label;
	void * itemData;
	wBool_t selected;
} item_t;

struct wList_t {
	WOBJ_COMMON
	int count, max;
	item_t * items;
	int last;
	int number;
	int colCnt;
	wWinPix_t * colWidths;
	long * valueP;
	wListCallBack_p action;
	int recursion;
	int editted;
	char * text;		/* editable droplist */
};
struct wChoice_t {
	WOBJ_COMMON
	long * valueP;
	long value;
	wChoiceCallBack_p action;
};
struct wString_t {
	WOBJ_COMMON
	char * valueP;
	wIndex_t valueL;
	wStringCallBack_p action;
	char * text;
	int textMax;
};
typedef struct {		/* colour buttons are wButton_t's with this as data */
	wDrawColor * valueP;
	wColorSelectButtonCallBack_p action;
	void * data;
	wDrawColor color;
} colorData_t;

static wWinPix_t textW( const char * s, int style ) { return (wWinPix_t)ceil( webTextWidth( s ? s : "", style ) ); }

static void addLabel( void * p, const char * label )
{
	wControl_p b = p;
	if ( label ) {
		b->hasLabel = TRUE;
		b->labelW = wLabelWidth( label );
	}
}

/* ---------------------------------------------------------------- buttons */

void wButtonSetLabel( wButton_p b, const char * label )
{
	if ( b->option & BO_ICON ) {
		webCtlIcon( b, webIconUrl( (wIcon_p)label ) );
	} else {
		webCtlText( b, label );
	}
}

void wButtonSetBusy( wButton_p b, int value )
{
	b->busy = value;
	webCtlPressed( b, value );
}

void webButtonDoAction( wButton_p b )
{
	if ( b->action ) { b->action( b->data ); }
}

wButton_p wButtonCreate( wWin_p parent, wWinPix_t x, wWinPix_t y, const char * help, const char * label,
                         long option, wWinPix_t width, wButtonCallBack_p action, void * data )
{
	bool icon = ( option & BO_ICON ) != 0;
	wButton_p b = webAlloc( parent, B_BUTTON, x, y, icon ? NULL : label, help, sizeof *b, data );
	b->option = option;
	b->action = action;
	if ( icon ) {
		wIcon_p ip = (wIcon_p)label;
		b->w = width > 0 ? width : ( ip ? ip->w : 16 ) + 10;
		b->h = ( ip ? ip->h : 16 ) + 10;
	} else {
		b->w = width > 0 ? width : textW( b->labelStr, 0 ) + 24;
		if ( width == 0 && b->w < MIN_BUTTON_W ) { b->w = MIN_BUTTON_W; }
		b->h = BUTTON_H;
	}
	webComputePos( (wControl_p)b );
	webCtlCreate( b, parent, icon ? "iconbutton" : "button", icon ? NULL : b->labelStr,
	              ( option & BB_DEFAULT ? 1 : 0 ) | ( option & BO_REPEAT ? 2 : 0 ) | ( option & BB_CANCEL ? 4 : 0 ), b->w, b->h );
	if ( icon && label ) { wButtonSetLabel( b, label ); }
	webPlace( (wControl_p)b );
	return b;
}

/* ---------------------------------------------------------------- colour buttons */

wButton_p wColorSelectButtonCreate( wWin_p parent, wWinPix_t x, wWinPix_t y, const char * help,
                                    const char * label, long option, wWinPix_t width, wDrawColor * valueP,
                                    wColorSelectButtonCallBack_p action, void * data )
{
	colorData_t * cd = calloc( 1, sizeof *cd );
	wButton_p b = webAlloc( parent, B_BUTTON, x, y, label, help, sizeof *b, cd );
	cd->valueP = valueP;
	cd->action = action;
	cd->data = data;
	b->option = option;
	b->w = 34;
	b->h = 22;
	webComputePos( (wControl_p)b );
	addLabel( b, label );
	webCtlCreate( b, parent, "color", NULL, 0, b->w, b->h );
	webPlace( (wControl_p)b );
	wColorSelectButtonSetColor( b, valueP ? *valueP : 0 );
	return b;
}
void wColorSelectButtonSetColor( wButton_p b, wDrawColor color )
{
	( (colorData_t *)b->data )->color = color;
	webColorSet( b, wDrawGetRGB( color ) );
}
wDrawColor wColorSelectButtonGetColor( wButton_p b ) { return ( (colorData_t *)b->data )->color; }

/* ---------------------------------------------------------------- radio buttons and toggles */

static wChoice_p choiceCreate( wType_e type, wWin_p parent, wWinPix_t x, wWinPix_t y, const char * help,
                               const char * label, long option, const char * const * labels, long * valueP,
                               wChoiceCallBack_p action, void * data )
{
	bool horz = ( option & BC_HORZ ) != 0;
	int n;
	if ( ( option & BC_NOBORDER ) == 0 ) {
		x += x >= 0 ? 1 : -1;
		y += y >= 0 ? 1 : -1;
	}
	wChoice_p b = webAlloc( parent, type, x, y, label, help, sizeof *b, data );
	b->option = option;
	b->action = action;
	b->valueP = valueP;
	for ( n = 0; labels[n]; n++ ) {
		wWinPix_t w = textW( labels[n], 0 ) + 28;
		if ( horz ) { b->w += w; } else if ( w > b->w ) { b->w = w; }
	}
	b->h = horz ? CHOICE_H : CHOICE_H * n;
	webComputePos( (wControl_p)b );
	addLabel( b, label );
	webCtlCreate( b, parent, type == B_RADIO ? "radio" : "toggle", NULL,
	              ( horz ? 1 : 0 ) | ( option & BC_NOBORDER ? 0 : 2 ), b->w, b->h );
	for ( n = 0; labels[n]; n++ ) { webChoiceItem( b, n, labels[n], NULL, textW( labels[n], 0 ) + 28 ); }
	webPlace( (wControl_p)b );
	b->value = type == B_RADIO ? -1 : 0;
	if ( valueP ) { b->value = *valueP; }
	webChoiceSet( b, b->value );
	return b;
}
wChoice_p wRadioCreate( wWin_p parent, wWinPix_t x, wWinPix_t y, const char * help, const char * label,
                        long option, const char * const * labels, long * valueP, wChoiceCallBack_p action, void * data )
{
	return choiceCreate( B_RADIO, parent, x, y, help, label, option, labels, valueP, action, data );
}
wChoice_p wToggleCreate( wWin_p parent, wWinPix_t x, wWinPix_t y, const char * help, const char * label,
                         long option, const char * const * labels, long * valueP, wChoiceCallBack_p action, void * data )
{
	return choiceCreate( B_TOGGLE, parent, x, y, help, label, option, labels, valueP, action, data );
}
void wRadioSetValue( wChoice_p b, long value ) { webChoiceSet( b, b->value = value ); }
long wRadioGetValue( wChoice_p b ) { return b->value; }
void wToggleSetValue( wChoice_p b, long value ) { webChoiceSet( b, b->value = value ); }
long wToggleGetValue( wChoice_p b ) { return b->value; }

/* ---------------------------------------------------------------- entry fields */

static wString_p stringControl;

wString_p wStringCreate( wWin_p parent, wWinPix_t x, wWinPix_t y, const char * help, const char * label,
                         long option, wWinPix_t width, char * valueP, wIndex_t valueL,
                         wStringCallBack_p action, void * data )
{
	wString_p b = webAlloc( parent, B_TEXT, x, y, label, help, sizeof *b, data );
	b->option = option;
	b->valueP = valueP;
	b->valueL = valueL;
	b->action = action;
	b->w = width ? width : 150;
	b->h = ENTRY_H;
	webComputePos( (wControl_p)b );
	addLabel( b, label );
	webCtlCreate( b, parent, "string", NULL, ( option & BO_READONLY ? 1 : 0 ) | ( option & BO_IGNFOCUS ? 2 : 0 ), b->w, b->h );
	webPlace( (wControl_p)b );
	if ( valueP ) { wStringSetValue( b, valueP ); }
	return b;
}
void wStringSetValue( wString_p b, const char * value )
{
	webCtlSetText( b, value, FALSE, FALSE );
}
void wStringSetWidth( wString_p b, wWinPix_t w )
{
	b->w = w;
	webCtlSize( b, b->w, b->h );
}
const char * wStringGetValue( wString_p b )
{
	int n = webCtlGetText( b, NULL, 0 ) + 1;
	if ( n > b->textMax ) { b->text = realloc( b->text, b->textMax = n + 64 ); }
	webCtlGetText( b, b->text, b->textMax );
	if ( b->valueL > 0 && (int)strlen( b->text ) >= b->valueL ) { b->text[b->valueL - 1] = 0; }
	return b->text;
}
void webStringUpdate( void )
{
	if ( stringControl && stringControl->action ) {
		wString_p b = stringControl;
		stringControl = NULL;
		b->action( wStringGetValue( b ), b->data );
	}
}

/* ---------------------------------------------------------------- lists */

static void listAddLabel( wList_p b, int inx, wIcon_p icon )
{
	webListRow( b, inx, b->items[inx].label, icon ? webIconUrl( icon ) : NULL );
}

static wList_p listCreate( wType_e type, wWin_p parent, wWinPix_t x, wWinPix_t y, const char * help,
                           const char * label, long option, long number, wWinPix_t width, long * valueP,
                           wListCallBack_p action, void * data )
{
	wList_p b = webAlloc( parent, type, x, y, label, help, sizeof *b, data );
	b->option = option;
	b->number = number;
	b->last = -1;
	b->valueP = valueP;
	b->action = action;
	b->w = width;
	b->h = type == B_LIST ? ( number + 1 ) * ROW_H : ENTRY_H;
	webComputePos( (wControl_p)b );
	addLabel( b, label );
	return b;
}

wList_p wListCreate( wWin_p parent, wWinPix_t x, wWinPix_t y, const char * help, const char * label,
                     long option, long number, wWinPix_t width, int colCnt, wWinPix_t * colWidths,
                     wBool_t * colRightJust, const char ** colTitles, long * valueP,
                     wListCallBack_p action, void * data )
{
	wList_p b = listCreate( B_LIST, parent, x, y, help, label, option, number, width, valueP, action, data );
	webCtlCreate( b, parent, "list", NULL, option & BL_MANY ? 1 : 0, b->w, b->h );
	b->colCnt = colCnt > 0 ? colCnt : 1;
	b->colWidths = calloc( b->colCnt, sizeof *b->colWidths );
	if ( colCnt > 0 ) {
		/* tab separated titles; widths, negative for right justified columns */
		size_t len = 1;
		char * widths = calloc( colCnt, 16 );
		for ( int i = 0; i < colCnt; i++ ) { len += colTitles && colTitles[i] ? strlen( colTitles[i] ) + 1 : 1; }
		char * titles = calloc( len, 1 );
		for ( int i = 0; i < colCnt; i++ ) {
			b->colWidths[i] = colWidths ? colWidths[i] : 0;
			sprintf( widths + strlen( widths ), "%s%ld", i ? "," : "",
			         colRightJust && colRightJust[i] ? -b->colWidths[i] : b->colWidths[i] );
			if ( i ) { strcat( titles, "\t" ); }
			if ( colTitles && colTitles[i] ) { strcat( titles, colTitles[i] ); }
		}
		webListColumns( b, colTitles ? titles : NULL, widths );
		free( titles );
		free( widths );
	}
	webPlace( (wControl_p)b );
	return b;
}
wList_p wDropListCreate( wWin_p parent, wWinPix_t x, wWinPix_t y, const char * help, const char * label,
                         long option, long number, wWinPix_t width, long * valueP, wListCallBack_p action, void * data )
{
	wList_p b = listCreate( B_DROPLIST, parent, x, y, help, label, option, number, width, valueP, action, data );
	webCtlCreate( b, parent, option & BL_EDITABLE ? "combo" : "droplist", NULL, 0, b->w, b->h );
	webPlace( (wControl_p)b );
	return b;
}
wList_p wComboListCreate( wWin_p parent, wWinPix_t x, wWinPix_t y, const char * help, const char * label,
                          long option, long number, wWinPix_t width, long * valueP, wListCallBack_p action, void * data )
{
	return wDropListCreate( parent, x, y, help, label, option | BL_EDITABLE, number, width, valueP, action, data );
}

static item_t * listItem( wList_p b, int inx )
{
	return inx >= 0 && inx < b->count ? &b->items[inx] : NULL;
}

void wListClear( wList_p b )
{
	for ( int i = 0; i < b->count; i++ ) { free( b->items[i].label ); }
	b->count = 0;
	b->last = -1;
	webListRemove( b, -1 );
}

/* as GTK's selection function: called for every row that changes state, also when the
 * application itself changes the selection */
static void changeSelection( wList_p b, int inx, bool on )
{
	item_t * it = listItem( b, inx );
	if ( it == NULL || (bool)it->selected == on ) { return; }
	it->selected = on;
	webListSelect( b, inx, on );
	b->last = inx;
	if ( b->valueP ) { *b->valueP = inx; }
	if ( b->action ) { b->action( inx, it->label, on, b->data, it->itemData ); }
}
static void unselectOthers( wList_p b, int keep )
{
	for ( int i = 0; i < b->count; i++ ) {
		if ( i != keep && b->items[i].selected ) { changeSelection( b, i, FALSE ); }
	}
}

void wListSetIndex( wList_p b, int inx )
{
	b->recursion++;
	if ( b->type == B_DROPLIST ) {
		b->editted = FALSE;
		webListSelect( b, inx, TRUE );
	} else if ( listItem( b, inx ) == NULL || !b->items[inx].selected || ( b->option & BL_MANY ) ) {
		unselectOthers( b, inx );
		changeSelection( b, inx, TRUE );
	}
	b->last = inx;
	b->recursion--;
}
wIndex_t wListFindValue( wList_p b, const char * val )
{
	for ( int i = 0; i < b->count; i++ ) {
		if ( strcmp( b->items[i].label, val ) == 0 ) { return i; }
	}
	return -1;
}
wIndex_t wListGetCount( wList_p b ) { return b->count; }
wIndex_t wListGetIndex( wList_p b ) { return b->last; }
void * wListGetItemContext( wList_p b, wIndex_t inx )
{
	item_t * it = listItem( b, inx );
	return it ? it->itemData : NULL;
}
wIndex_t wListGetValues( wList_p b, char * label, int size, void ** listData, void ** itemData )
{
	const char * text = "";
	void * data = NULL;
	if ( b->type == B_DROPLIST && b->editted ) {
		text = b->text ? b->text : "";
		b->last = -1;
	} else {
		if ( b->last > b->count - 1 ) { b->last = b->count - 1; }
		item_t * it = listItem( b, b->last );
		if ( it ) {
			text = it->label;
			data = it->itemData;
		}
	}
	if ( label ) { strncpy( label, text, size ); }
	if ( listData ) { *listData = b->data; }
	if ( itemData ) { *itemData = data; }
	return b->last;
}
wBool_t wListGetItemSelected( wList_p b, wIndex_t inx )
{
	item_t * it = listItem( b, inx );
	return it ? it->selected : FALSE;
}
wIndex_t wListGetSelectedCount( wList_p b )
{
	int n = 0;
	for ( int i = 0; i < b->count; i++ ) { if ( b->items[i].selected ) { n++; } }
	return n;
}
void wListSelectAll( wList_p b )
{
	for ( int i = 0; i < b->count; i++ ) { changeSelection( b, i, TRUE ); }
}
wBool_t wListSetValues( wList_p b, wIndex_t row, const char * label, wIcon_p icon, void * itemData )
{
	item_t * it = listItem( b, row );
	if ( it == NULL ) { return FALSE; }
	char * s = strdup( label ? label : "" );
	free( it->label );
	it->label = s;
	it->itemData = itemData;
	listAddLabel( b, row, icon );
	return TRUE;
}
void wListDelete( wList_p b, wIndex_t inx )
{
	if ( listItem( b, inx ) == NULL ) { return; }
	free( b->items[inx].label );
	memmove( b->items + inx, b->items + inx + 1, ( b->count - inx - 1 ) * sizeof *b->items );
	b->count--;
	webListRemove( b, inx );
	if ( b->last >= inx - 1 ) { b->last = -1; }
}
int wListGetColumnWidths( wList_p b, int colCnt, wWinPix_t * widths )
{
	if ( b->type != B_LIST || b->colWidths == NULL ) { return 0; }
	for ( int i = 0; i < colCnt; i++ ) { widths[i] = i < b->colCnt ? b->colWidths[i] : 0; }
	return b->colCnt;
}
wIndex_t wListAddValue( wList_p b, const char * label, wIcon_p icon, void * itemData )
{
	if ( b->count >= b->max ) {
		b->max = b->max ? b->max * 2 : 16;
		b->items = realloc( b->items, b->max * sizeof *b->items );
	}
	item_t * it = &b->items[b->count];
	it->label = strdup( label ? label : "" );
	it->itemData = itemData;
	it->selected = FALSE;
	listAddLabel( b, b->count, icon );
	b->count++;
	if ( b->type == B_LIST ) { b->last = b->count; }	/* clipped to the last row when used */
	if ( b->count == 1 ) { b->last = 0; }
	return b->count - 1;
}
void wListSetSize( wList_p b, wWinPix_t w, wWinPix_t h )
{
	b->w = w;
	if ( b->type == B_LIST ) { b->h = h; }
	webCtlSize( b, b->w, b->h );
}
void wListSetValue( wList_p b, const char * val )
{
	if ( b->type != B_DROPLIST ) { return; }
	b->recursion++;
	b->editted = TRUE;
	free( b->text );
	b->text = strdup( val ? val : "" );
	webCtlSetText( b, b->text, FALSE, FALSE );
	if ( b->action ) { b->action( -1, b->text, 0, b->data, NULL ); }
	b->recursion--;
}

static void listEvent( wList_p b, webEvent_t * ev )
{
	int inx = ev->code;
	if ( b->type == B_LIST ) {
		if ( listItem( b, inx ) == NULL ) { return; }
		if ( !( b->option & BL_MANY ) ) {
			unselectOthers( b, inx );
			changeSelection( b, inx, TRUE );
		} else if ( ( ev->mods & WKEY_SHIFT ) && b->last >= 0 && b->last < b->count ) {
			int from = b->last, step = from <= inx ? 1 : -1;
			for ( int i = from; i != inx + step; i += step ) { changeSelection( b, i, TRUE ); }
		} else if ( ev->mods & WKEY_CTRL ) {
			changeSelection( b, inx, !b->items[inx].selected );
		} else {
			unselectOthers( b, inx );
			changeSelection( b, inx, TRUE );
		}
		return;
	}
	if ( inx < 0 ) {	/* text typed into an editable list */
		b->editted = TRUE;
		free( b->text );
		b->text = strdup( ev->str ? ev->str : "" );
		b->last = -1;
		if ( b->valueP ) { *b->valueP = -1; }
		if ( b->action ) { b->action( -1, b->text, 1, b->data, NULL ); }
	} else if ( listItem( b, inx ) && ( b->last != inx || b->editted ) ) {
		b->editted = FALSE;
		b->last = inx;
		if ( b->valueP ) { *b->valueP = inx; }
		if ( b->action ) { b->action( inx, b->items[inx].label, 1, b->data, b->items[inx].itemData ); }
	}
}

/* ---------------------------------------------------------------- multi-line text */

struct wText_t { WOBJ_COMMON char * title; int modified; };

wText_p wTextCreate( wWin_p parent, wWinPix_t x, wWinPix_t y, const char * help, const char * label,
                     long option, wWinPix_t width, wWinPix_t height )
{
	wText_p b = webAlloc( parent, B_MULTITEXT, x, y, label, help, sizeof *b, NULL );
	b->option = option;
	b->w = option & BT_CHARUNITS ? width * 7 : width;
	b->h = option & BT_CHARUNITS ? height * 14 : height;
	webComputePos( (wControl_p)b );
	addLabel( b, label );
	webCtlCreate( b, parent, "text", NULL, ( option & BO_READONLY ? 1 : 0 ) | ( option & BT_FIXEDFONT ? 2 : 0 ), b->w, b->h );
	webPlace( (wControl_p)b );
	return b;
}
void wTextClear( wText_p b ) { webCtlSetText( b, "", FALSE, TRUE ); b->modified = FALSE; }
void wTextAppend( wText_p b, const char * text ) { webCtlSetText( b, text, TRUE, ( b->option & BT_TOP ) != 0 ); }
void wTextSetReadonly( wText_p b, wBool_t ro )
{
	b->option = ro ? b->option | BO_READONLY : b->option & ~BO_READONLY;
	webCtlPressed( b, ro );	/* text areas: read-only flag */
}
int wTextGetSize( wText_p b ) { return webCtlGetText( b, NULL, 0 ) + 1; }
void wTextGetText( wText_p b, char * buf, int len ) { webCtlGetText( b, buf, len ); }
wBool_t wTextGetModified( wText_p b ) { return b->modified; }
void wTextSetSize( wText_p b, wWinPix_t w, wWinPix_t h )
{
	b->w = w;
	b->h = h;
	webCtlSize( b, w, h );
}
void wTextComputeSize( wText_p b, wWinPix_t rows, wWinPix_t cols, wWinPix_t * w, wWinPix_t * h )
{
	*w = rows * 7;
	*h = cols * 14;
}
void wTextSetPosition( wText_p b, int pos ) { }
wBool_t wTextSave( wText_p b, const char * fileName )
{
	FILE * f = fopen( fileName, "w" );
	if ( f == NULL ) {
		wNoticeEx( NT_ERROR, fileName, "Ok", NULL );
		return FALSE;
	}
	int n = wTextGetSize( b );
	char * s = malloc( n );
	wTextGetText( b, s, n );
	fputs( s, f );
	free( s );
	fclose( f );
	return TRUE;
}
wBool_t wTextPrint( wText_p b )
{
	int n = wTextGetSize( b );
	char * s = malloc( n );
	wTextGetText( b, s, n );
	webPrintText( "XTrackCAD", s );
	free( s );
	return TRUE;
}

/* ---------------------------------------------------------------- messages and status fields */

struct wMessage_t { WOBJ_COMMON };
struct wStatus_t { WOBJ_COMMON };

wWinPix_t wMessageGetWidth( const char * s ) { return wLabelWidth( s ); }
wWinPix_t wMessageGetHeight( long flags )
{
	if ( flags & COMBOBOX ) { return ENTRY_H; }
	return flags & BM_LARGE ? 24 : flags & BM_SMALL ? 14 : 18;
}
wMessage_p wMessageCreateEx( wWin_p parent, wWinPix_t x, wWinPix_t y, const char * label,
                             wWinPix_t width, const char * msg, long flags )
{
	int style = flags & BM_LARGE ? 1 : flags & BM_SMALL ? 2 : 0;
	wMessage_p b = webAlloc( parent, B_MESSAGE, x, y, NULL, NULL, sizeof *b, NULL );
	b->w = width ? width : textW( msg, style );
	b->h = wMessageGetHeight( flags & ~COMBOBOX );
	webComputePos( (wControl_p)b );
	webCtlCreate( b, parent, "message", msg, style, b->w, b->h );
	webPlace( (wControl_p)b );
	return b;
}
void wMessageSetValue( wMessage_p b, const char * msg ) { webCtlText( b, msg ); }
void wMessageSetWidth( wMessage_p b, wWinPix_t w ) { b->w = w; webCtlSize( b, w, b->h ); }

wWinPix_t wStatusGetWidth( const char * s ) { return textW( s, 0 ) + 12; }
wWinPix_t wStatusGetHeight( long flags ) { return flags & COMBOBOX ? ENTRY_H : 20; }
wStatus_p wStatusCreate( wWin_p parent, wWinPix_t x, wWinPix_t y, const char * label, wWinPix_t width, const char * msg )
{
	wStatus_p b = webAlloc( parent, B_STATUS, x, y, NULL, label, sizeof *b, NULL );
	b->w = width;
	b->h = wStatusGetHeight( 0 );
	webComputePos( (wControl_p)b );
	webCtlCreate( b, parent, "status", msg, 0, b->w, b->h );
	webPlace( (wControl_p)b );
	return b;
}
void wStatusSetValue( wStatus_p b, const char * msg ) { webCtlText( b, msg ); }
void wStatusSetWidth( wStatus_p b, wWinPix_t w ) { b->w = w; webCtlSize( b, w, b->h ); }

/* ---------------------------------------------------------------- decorations */

struct wBox_t { WOBJ_COMMON };
struct wLine_t { WOBJ_COMMON };

wBox_p wBoxCreate( wWin_p parent, wWinPix_t x, wWinPix_t y, const char * label, wBoxType_e type, wWinPix_t w, wWinPix_t h )
{
	wBox_p b = webAlloc( parent, B_BOX, x, y, label, NULL, sizeof *b, NULL );
	b->w = w;
	b->h = h;
	webComputePos( (wControl_p)b );
	webCtlCreate( b, parent, "box", NULL, type, w, h );
	webPlace( (wControl_p)b );
	return b;
}
void wBoxSetSize( wBox_p b, wWinPix_t w, wWinPix_t h )
{
	b->w = w;
	b->h = h;
	webCtlSize( b, w, h );
}
wLine_p wLineCreate( wWin_p parent, const char * label, int count, wLines_t * lines )
{
	wLine_p b = webAlloc( parent, B_LINES, 0, 0, label, NULL, sizeof *b, NULL );
	for ( int i = 0; i < count; i++ ) {
		wLines_t * l = &lines[i];
		if ( l->x0 > b->w ) { b->w = l->x0; }
		if ( l->x1 > b->w ) { b->w = l->x1; }
		if ( l->y0 > b->h ) { b->h = l->y0; }
		if ( l->y1 > b->h ) { b->h = l->y1; }
		webCtlLines( parent, l->x0, l->y0, l->x1, l->y1, l->width );
	}
	webPlace( (wControl_p)b );
	return b;
}
wControl_p wBitmapCreate( wWin_p parent, wWinPix_t x, wWinPix_t y, long option, const struct wIcon_t * icon )
{
	wControl_p b = webAlloc( parent, B_BITMAP, x, y, NULL, NULL, sizeof *b, NULL );
	b->w = icon->w;
	b->h = icon->h;
	b->option = option;
	webComputePos( b );
	webCtlCreate( b, parent, "bitmap", NULL, 0, b->w, b->h );
	webCtlIcon( b, webIconUrl( (wIcon_p)icon ) );
	webPlace( b );
	return b;
}

/* ---------------------------------------------------------------- events */

void webWidgetEvent( webEvent_t * ev )
{
	wControl_p b = ev->target;
	switch ( ev->type ) {
	case EV_BUTTON:
		webStringUpdate();
		webButtonDoAction( (wButton_p)b );
		break;
	case EV_CHOICE: {
		wChoice_p c = (wChoice_p)b;
		c->value = ev->code;
		if ( c->valueP ) { *c->valueP = c->value; }
		if ( c->action ) { c->action( c->value, c->data ); }
		break;
	}
	case EV_STRING_CHANGED:
		if ( b->type == B_MULTITEXT ) {
			( (wText_p)b )->modified = TRUE;
		} else {
			stringControl = (wString_p)b;
		}
		break;
	case EV_STRING_DONE: {
		wString_p s = (wString_p)b;
		if ( stringControl == s ) { stringControl = NULL; }
		if ( s->action ) { s->action( wStringGetValue( s ), s->data ); }
		break;
	}
	case EV_STRING_ENTER: {
		wString_p s = (wString_p)b;
		const char * v = wStringGetValue( s );
		if ( s->valueP ) { strcpy( s->valueP, v ); }
		if ( s->action ) { s->action( "\n", s->data ); }
		break;
	}
	case EV_LIST:
		webStringUpdate();
		listEvent( (wList_p)b, ev );
		break;
	case EV_COLOR: {
		colorData_t * cd = b->data;
		cd->color = wDrawFindColor( ev->code );
		if ( cd->valueP ) { *cd->valueP = cd->color; }
		if ( cd->action ) { cd->action( cd->data, cd->color ); }
		break;
	}
	default:
		break;
	}
}
