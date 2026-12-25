/* Menus. Based on app/wlib/gtklib/menu.c of XTrackCAD.
 * SPDX-License-Identifier: GPL-2.0-or-later */
#include "web.h"

typedef enum { M_MENU, M_SEPARATOR, M_PUSH, M_LIST, M_LISTITEM, M_TOGGLE, M_RADIO } mtype_e;

typedef struct wMenuItem_t * wMenuItem_p;
#define MOBJ_COMMON \
		WOBJ_COMMON \
		mtype_e mtype; \
		wMenu_p menu; \
		wBool_t enabled; \
		wBool_t set; \
		wMenuCallBack_p action;

struct wMenuItem_t { MOBJ_COMMON };
struct wMenu_t {
	MOBJ_COMMON
	wMenuItem_p first, last;
	wMenuTraceCallBack_p traceFunc;
	void * traceData;
};
struct wMenuPush_t { MOBJ_COMMON };
struct wMenuRadio_t { MOBJ_COMMON };
struct wMenuToggle_t { MOBJ_COMMON };
struct wMenuList_t {
	MOBJ_COMMON
	int max, count;
	wMenuListCallBack_p listAction;
	struct listItem_t {
		MOBJ_COMMON
		wMenuList_p list;
	} ** items;
};

static void * itemCreate( wMenu_p m, mtype_e type, const char * help, const char * label, int size,
                          long accel, wMenuCallBack_p action, void * data )
{
	static const char * kinds[] = { "menu", "separator", "push", "list", "item", "toggle", "radio" };
	wMenuItem_p mi = webAlloc( NULL, B_MENUITEM, 0, 0, label, help, size, data );
	mi->mtype = type;
	mi->menu = m;
	mi->enabled = TRUE;
	mi->action = action;
	if ( m ) {
		if ( m->first == NULL ) { m->first = mi; } else { m->last->next = (wControl_p)mi; }
		m->last = mi;
	}
	webMenuCreate( mi, m, kinds[type], mi->labelStr, accel, -1 );
	return mi;
}

wMenuPush_p wMenuPushCreate( wMenu_p m, const char * help, const char * label, long accel, wMenuCallBack_p action, void * data )
{
	return itemCreate( m, M_PUSH, help, label, sizeof( struct wMenuPush_t ), accel, action, data );
}
wMenuRadio_p wMenuRadioCreate( wMenu_p m, const char * help, const char * label, long accel, wMenuCallBack_p action, void * data )
{
	return itemCreate( m, M_RADIO, help, label, sizeof( struct wMenuRadio_t ), accel, action, data );
}
wMenuToggle_p wMenuToggleCreate( wMenu_p m, const char * help, const char * label, long accel, wBool_t set, wMenuCallBack_p action, void * data )
{
	wMenuToggle_p mt = itemCreate( m, M_TOGGLE, help, label, sizeof( struct wMenuToggle_t ), accel, action, data );
	wMenuToggleSet( mt, set );
	return mt;
}
wMenu_p wMenuMenuCreate( wMenu_p m, const char * help, const char * label )
{
	return itemCreate( m, M_MENU, help, label, sizeof( struct wMenu_t ), 0, NULL, NULL );
}
void wMenuSeparatorCreate( wMenu_p m )
{
	itemCreate( m, M_SEPARATOR, NULL, "", sizeof( struct wMenuItem_t ), 0, NULL, NULL );
}

static wMenu_p topMenu( wWin_p w, const char * kind, const char * label )
{
	wMenu_p m = webAlloc( w, B_MENU, 0, 0, label, NULL, sizeof *m, NULL );
	m->enabled = TRUE;
	webMenuCreate( m, w, kind, m->labelStr, 0, -1 );
	return m;
}
wMenu_p wMenuBarAdd( wWin_p w, const char * help, const char * label ) { return topMenu( w, "bar", label ); }
wMenu_p wMenuPopupCreate( wWin_p w, const char * label ) { return topMenu( w, "popup", label ); }
wMenu_p wMenuCreate( wWin_p parent, wWinPix_t x, wWinPix_t y, const char * help, const char * label, long option )
{
	bool icon = ( option & BO_ICON ) != 0;
	wMenu_p m = webAlloc( parent, B_MENU, x, y, icon ? NULL : label, help, sizeof *m, NULL );
	m->option = option;
	m->enabled = TRUE;
	webComputePos( (wControl_p)m );
	m->w = icon ? ( (wIcon_p)label )->w + 10 : (wWinPix_t)webTextWidth( m->labelStr, 0 ) + 36;
	m->h = icon ? ( (wIcon_p)label )->h + 10 : 26;
	if ( !icon && m->w < 80 ) { m->w = 80; }
	webCtlCreate( m, parent, icon ? "iconbutton" : "menubutton", m->labelStr, 0, m->w, m->h );
	if ( icon ) { webCtlIcon( m, webIconUrl( (wIcon_p)label ) ); }
	webMenuCreate( m, parent, "button", m->labelStr, 0, -1 );
	webPlace( (wControl_p)m );
	return m;
}
void wMenuPopupShow( wMenu_p m ) { webMenuPopup( m ); }

void wMenuPushEnable( wMenuPush_p mi, wBool_t enable )
{
	if ( mi->enabled == enable ) { return; }
	mi->enabled = enable;
	webMenuState( mi, enable, -1 );
}
void wMenuToggleEnable( wMenuToggle_p mt, wBool_t enable )
{
	mt->enabled = enable;
	webMenuState( mt, enable, -1 );
}
wBool_t wMenuToggleGet( wMenuToggle_p mt ) { return mt->set; }
wBool_t wMenuToggleSet( wMenuToggle_p mt, wBool_t set )
{
	if ( mt == NULL ) { return 0; }
	wBool_t old = mt->set;
	mt->set = set;
	webMenuState( mt, -1, set != 0 );
	return old;
}
void wMenuRadioSetActive( wMenuRadio_p mi )
{
	for ( wMenuItem_p p = mi->menu->first; p; p = (wMenuItem_p)p->next ) {
		if ( p->mtype == M_RADIO && p->set != ( p == (wMenuItem_p)mi ) ) {
			p->set = p == (wMenuItem_p)mi;
			webMenuState( p, -1, p->set );
		}
	}
}

/* ---- lists of recently used files etc. */

wMenuList_p wMenuListCreate( wMenu_p m, const char * help, int max, wMenuListCallBack_p action )
{
	wMenuList_p ml = itemCreate( m, M_LIST, NULL, "<Empty List>", sizeof *ml, 0, NULL, NULL );
	ml->max = max;
	ml->listAction = action;
	return ml;
}
static void listRemove( wMenuList_p ml, int inx )
{
	webMenuRemove( ml->items[inx] );
	free( ml->items[inx]->labelStr );
	free( ml->items[inx] );
	memmove( ml->items + inx, ml->items + inx + 1, ( ml->count - inx - 1 ) * sizeof *ml->items );
	ml->count--;
}
void wMenuListDelete( wMenuList_p ml, const char * label )
{
	for ( int i = 0; i < ml->count; i++ ) {
		if ( strcmp( ml->items[i]->labelStr, label ) == 0 ) {
			listRemove( ml, i );
			break;
		}
	}
	webMenuState( ml, -1, ml->count == 0 );
}
void wMenuListAdd( wMenuList_p ml, int index, const char * label, const void * data )
{
	wMenuListDelete( ml, label );
	if ( ml->max > 0 && ml->count >= ml->max ) { listRemove( ml, ml->count - 1 ); }
	if ( index < 0 ) { index = 0; }
	if ( index > ml->count ) { index = ml->count; }
	struct listItem_t * mi = webAlloc( NULL, B_MENUITEM, 0, 0, NULL, NULL, sizeof *mi, (void *)data );
	mi->labelStr = strdup( label );
	mi->mtype = M_LISTITEM;
	mi->menu = ml->menu;
	mi->enabled = TRUE;
	mi->list = ml;
	ml->items = realloc( ml->items, ( ml->count + 1 ) * sizeof *ml->items );
	memmove( ml->items + index + 1, ml->items + index, ( ml->count - index ) * sizeof *ml->items );
	ml->items[index] = mi;
	ml->count++;
	webMenuCreate( mi, ml, "item", label, 0, index );
	webMenuState( ml, -1, FALSE );
}
const char * wMenuListGet( wMenuList_p ml, int index, void ** data )
{
	if ( index < 0 || index >= ml->count ) {
		if ( data ) { *data = NULL; }
		return NULL;
	}
	if ( data ) { *data = ml->items[index]->data; }
	return ml->items[index]->labelStr;
}
void wMenuListClear( wMenuList_p ml )
{
	while ( ml->count > 0 ) { listRemove( ml, ml->count - 1 ); }
	webMenuState( ml, -1, TRUE );
}

/* ---- actions */

static void help( void * context )
{
	if ( (intptr_t)context == 3 ) {
		extern const char * GetCurCommandName( void );
		wHelp( GetCurCommandName() );
	} else {
		wHelp( "contents" );
	}
}
void wMenuAddHelp( wMenu_p m )
{
	wMenuPushCreate( m, NULL, "&Contents", 0, help, (void *)1 );
	wMenuPushCreate( m, NULL, "Co&mmand Context help", 0, help, (void *)3 );
}
void wDoAccelHelp( wAccelKey_e key, void * context ) { help( context ); }

void wMenuSetTraceCallBack( wMenu_p m, wMenuTraceCallBack_p func, void * data )
{
	m->traceFunc = func;
	m->traceData = data;
}

static bool runItem( wMenuItem_p mi )
{
	if ( !mi->enabled ) {
		wBeep();
		return FALSE;
	}
	switch ( mi->mtype ) {
	case M_TOGGLE:
		wMenuToggleSet( (wMenuToggle_p)mi, !mi->set );
		break;
	case M_RADIO:
		wMenuRadioSetActive( (wMenuRadio_p)mi );
		break;
	case M_PUSH:
		break;
	default:
		return FALSE;
	}
	if ( mi->action ) { mi->action( mi->data ); }
	return TRUE;
}

void webMenuEvent( webEvent_t * ev )
{
	wMenuItem_p mi = ev->target;
	if ( mi->mtype == M_LISTITEM ) {
		struct listItem_t * li = (struct listItem_t *)mi;
		char * label = strdup( li->labelStr );	/* the callback may change the list */
		li->list->listAction( 0, label, li->data );
		free( label );
		return;
	}
	if ( runItem( mi ) && mi->menu && mi->menu->traceFunc ) {
		mi->menu->traceFunc( mi->menu, mi->labelStr, mi->menu->traceData );
	}
}

wBool_t wMenuAction( wMenu_p m, const char * label )
{
	for ( wMenuItem_p mi = m->first; mi; mi = (wMenuItem_p)mi->next ) {
		if ( strcmp( mi->labelStr, label ) == 0 ) {
			runItem( mi );
			return TRUE;
		}
	}
	return FALSE;
}
