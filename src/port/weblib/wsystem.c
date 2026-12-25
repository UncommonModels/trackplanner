/* Files, preferences, help and system information.
 * Based on app/wlib/gtklib (wpref.c, filesel.c, sysinfo.c, help.c) of XTrackCAD.
 * SPDX-License-Identifier: GPL-2.0-or-later */
#include <ctype.h>
#include <errno.h>
#include <sys/stat.h>
#include "web.h"

#define HOME_DIR "/home/web"		/* kept in the browser's storage (IndexedDB) */
#define WORK_DIR HOME_DIR "/.xtrkcad"
#define LIB_DIR "/share/xtrkcad"

void wInitAppName( char * name ) { }
const char * wGetAppLibDir( void ) { return LIB_DIR; }
const char * wGetAppWorkDir( void )
{
	mkdir( HOME_DIR, 0777 );
	mkdir( WORK_DIR, 0777 );
	return WORK_DIR;
}
const char * wGetUserHomeDir( void ) { return HOME_DIR; }
const char * wGetUserHomeRootDir( void ) { return HOME_DIR; }
char * wGetTempPath( void ) { return "/tmp/xtc"; }
char * wGetOSVersion( void ) { return "Web browser"; }
char * wGetUserID( void ) { return "web"; }
const char * wGetPlatformVersion( void ) { return "WebAssembly"; }
const char * wMemStats( void ) { return "No stats available"; }

static bool audioOn;
void wSetAudio( bool on ) { audioOn = on; }
void wBeep( void ) { if ( audioOn ) { webBeep(); } }
void wGetDisplaySize( wWinPix_t * w, wWinPix_t * h )
{
	int iw, ih;
	webDisplaySize( &iw, &ih );
	*w = iw;
	*h = ih;
}
void wHelp( const char * topic ) { webHelp( topic ); }
unsigned wOpenFileExternal( char * name ) { webOpenExternal( name ); return TRUE; }

bool wSystemToUTF8( const char * in, char * out, unsigned len ) { strncpy( out, in, len ); return TRUE; }
bool wUTF8ToSystem( const char * in, char * out, unsigned len ) { strncpy( out, in, len ); return TRUE; }
bool wIsUTF8( const char * s ) { return TRUE; }

/* ---------------------------------------------------------------- file selection */

struct wFilSel_t {
	wFilSelMode_e mode;
	int opt;
	char * title;
	char * patterns;
	wFilSelCallBack_p action;
	void * data;
};
struct wFilSel_t * wFilSelCreate( wWin_p w, wFilSelMode_e mode, int opt, const char * title, const char * patterns,
                                  wFilSelCallBack_p action, void * data )
{
	struct wFilSel_t * fs = calloc( 1, sizeof *fs );
	fs->mode = mode;
	fs->opt = opt;
	fs->title = strdup( title );
	fs->patterns = strdup( patterns ? patterns : "" );
	fs->action = action;
	fs->data = data;
	return fs;
}
int wFilSelect( struct wFilSel_t * fs, const char * dir )
{
	int cnt = 0, download;
	char * names[256];
	webFileDialog( fs->mode, fs->opt, fs->title, fs->patterns, dir ? dir : HOME_DIR );
	char * s = webWaitResult( &download );
	for ( char * cp = s ? strtok( s, "\n" ) : NULL; cp && cnt < 256; cp = strtok( NULL, "\n" ) ) {
		names[cnt++] = strdup( cp );
	}
	free( s );
	if ( cnt > 0 ) {
		if ( fs->action ) { fs->action( cnt, names, fs->data ); }
		if ( fs->mode != FS_LOAD && download ) { webFileSaved( names[0] ); }
		for ( int i = 0; i < cnt; i++ ) { free( names[i] ); }
	}
	return 1;
}

/* ---------------------------------------------------------------- preferences */

typedef struct { char * section, * name, * val; } pref_t;
static pref_t * prefs;
static int prefCnt, prefMax;
static bool prefInitted;
static char profileFile[512];
bool webPrefsDirty;

static void setProfileName( const char * name )
{
	if ( name && *name ) {
		snprintf( profileFile, sizeof profileFile, "%s", name );
	} else {
		snprintf( profileFile, sizeof profileFile, "%s/xtrkcad.rc", wGetAppWorkDir() );
	}
}
char * wGetProfileFilename( void ) { return profileFile; }

static pref_t * findPref( const char * section, const char * name )
{
	for ( pref_t * p = prefs; p < prefs + prefCnt; p++ ) {
		if ( strcmp( p->section, section ) == 0 && strcmp( p->name, name ) == 0 ) { return p; }
	}
	return NULL;
}
static void setPref( const char * section, const char * name, const char * val )
{
	pref_t * p = findPref( section, name );
	char * copy = val ? strdup( val ) : NULL;
	if ( p == NULL ) {
		if ( prefCnt >= prefMax ) { prefs = realloc( prefs, ( prefMax += 100 ) * sizeof *prefs ); }
		p = &prefs[prefCnt++];
		p->section = strdup( section );
		p->name = strdup( name );
	} else {
		free( p->val );
	}
	p->val = copy;
}
static char * skip( char * s ) { while ( *s == ' ' || *s == '\t' ) { s++; } return s; }

static void readPrefs( const char * name, bool update )
{
	char line[8192];
	prefInitted = TRUE;
	setProfileName( name );
	FILE * f = fopen( profileFile, "r" );
	if ( f == NULL ) { return; }
	while ( fgets( line, sizeof line, f ) ) {
		char * section = skip( line ), * key, * val, * end;
		if ( *section == '\n' || *section == '#' || ( key = strchr( section, '.' ) ) == NULL ) { continue; }
		*key = 0;
		key = skip( key + 1 );
		if ( ( val = strchr( key, ':' ) ) == NULL ) { continue; }
		*val = 0;
		val = skip( val + 1 );
		for ( end = val + strlen( val ); end > val && isspace( (unsigned char)end[-1] ); end-- );
		*end = 0;
		if ( !update || findPref( section, key ) ) { setPref( section, key, val ); }
	}
	fclose( f );
	if ( update ) { setProfileName( NULL ); }
}
void wPrefsLoad( char * name ) { readPrefs( name, TRUE ); }

void wPrefSetString( const char * section, const char * name, const char * val )
{
	if ( !prefInitted ) { readPrefs( "", FALSE ); }
	setPref( section, name, val );
	webPrefsDirty = TRUE;
}
char * wPrefGetStringBasic( const char * section, const char * name )
{
	if ( !prefInitted ) { readPrefs( "", FALSE ); }
	pref_t * p = findPref( section, name );
	return p ? p->val : NULL;
}
void wPrefSetInteger( const char * section, const char * name, long val )
{
	char tmp[32];
	sprintf( tmp, "%ld", val );
	wPrefSetString( section, name, tmp );
}
wBool_t wPrefGetIntegerBasic( const char * section, const char * name, long * res, long def )
{
	const char * s = wPrefGetStringBasic( section, name );
	char * end;
	*res = def;
	if ( s == NULL ) { return FALSE; }
	long v = strtol( s, &end, 10 );
	if ( end == s ) { return FALSE; }
	*res = v;
	return TRUE;
}
void wPrefSetFloat( const char * section, const char * name, double val )
{
	char tmp[64];
	snprintf( tmp, sizeof tmp, "%0.6f", val );
	wPrefSetString( section, name, tmp );
}
wBool_t wPrefGetFloatBasic( const char * section, const char * name, double * res, double def )
{
	const char * s = wPrefGetStringBasic( section, name );
	char * end;
	*res = def;
	if ( s == NULL ) { return FALSE; }
	double v = strtod( s, &end );
	if ( end == s ) { return FALSE; }
	*res = v;
	return TRUE;
}
void wPrefFlush( char * name )
{
	if ( !prefInitted ) { return; }
	setProfileName( name );
	FILE * f = fopen( profileFile, "w" );
	if ( f ) {
		for ( pref_t * p = prefs; p < prefs + prefCnt; p++ ) {
			if ( p->val ) { fprintf( f, "%s.%s: %s\n", p->section, p->name, p->val ); }
		}
		fclose( f );
		if ( !name || !*name ) { webPrefsDirty = FALSE; }
	} else {
		wNoticeEx( NT_ERROR, strerror( errno ), "Ok", NULL );
	}
	if ( name && *name ) { setProfileName( NULL ); }
}
void wPrefReset( void )
{
	for ( pref_t * p = prefs; p < prefs + prefCnt; p++ ) {
		free( p->section );
		free( p->name );
		free( p->val );
	}
	prefCnt = 0;
	prefInitted = FALSE;
}
void wPrefTokenize( char * line, char ** section, char ** name, char ** value )
{
	*section = strtok( line, "." );
	*name = strtok( NULL, ":" );
	*value = strtok( NULL, "\n" );
	if ( *value ) {
		char * s = skip( *value ), * end = s + strlen( s );
		while ( end > s && isspace( (unsigned char)end[-1] ) ) { *--end = 0; }
		memmove( *value, s, strlen( s ) + 1 );
	}
}
void wPrefFormatLine( const char * section, const char * name, const char * value, char * result )
{
	sprintf( result, "%s.%s: %s", section, name, value ? value : "" );
}
