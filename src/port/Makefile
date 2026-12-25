# XTrackCAD -> WebAssembly.  Run via ./build.sh, which checks the toolchain first.
#   make -j8            build assets/xtrkcad/{xtrkcad.js,xtrkcad.wasm,share.data.gz,icons/}
#   make -j8 DEBUG=1    unoptimised, with assertions (separate object directory)
# Everything intermediate lives in port/build/, which is git-ignored and safe to delete.
ROOT   := $(abspath ..)
B      := $(ROOT)/port/build
SRC    := $(B)/src
X      := $(SRC)/xtrkcad/app
GEN    := $(B)/gen
OUT    := $(abspath $(ROOT)/..)/assets/xtrkcad
VER    := 5.3.1HS1
HOSTCC ?= cc

ifdef DEBUG
O      := $(B)/obj-debug
OPT    := -O1 -g2
LDOPT  := -O1 -g2 -sASSERTIONS=1
else
O      := $(B)/obj
OPT    := -O2
LDOPT  := -O2
endif

# no build paths in the published file
MAP := -ffile-prefix-map=$(ROOT)=.
CFLAGS := $(OPT) $(MAP) -std=gnu17 -Wno-everything -Werror=implicit-function-declaration \
  -DXTRKCAD_CMAKE_BUILD \
  -sUSE_ZLIB=1 -I$(GEN) -I$(X)/bin -idirafter $(X)/bin/include -I$(X)/wlib/include -I$(X)/cornu \
  -I$(X)/dynstring -I$(X)/cJSON -I$(X)/help -I$(SRC)/mxml -I$(SRC)/libzip/lib -I$(SRC)/libzip/build
# XTrackCAD calls some callbacks through differently typed pointers, which WebAssembly would trap
LDFLAGS := $(LDOPT) -sEMULATE_FUNCTION_POINTER_CASTS=1 -sUSE_ZLIB=1 -sASYNCIFY=1 -sASYNCIFY_STACK_SIZE=262144 -sSTACK_SIZE=4MB \
  -sASYNCIFY_IMPORTS=webNextEvent,webSleep,webImageLoad -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=64MB \
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=createXTrackCAD -sENVIRONMENT=web -sFORCE_FILESYSTEM=1 \
  -sEXIT_RUNTIME=0 -sINVOKE_RUN=0 -lidbfs.js -sEXPORTED_FUNCTIONS=_main,_malloc,_free \
  -sEXPORTED_RUNTIME_METHODS=FS,IDBFS,callMain,ENV,UTF8ToString,HEAPU8 \
  --js-library $(ROOT)/port/weblib/library_wlib.js

CORE := $(shell cat $(GEN)/core.list 2>/dev/null)
OBJS := $(CORE:%=$(O)/core/%.o) $(O)/core/svgformat.o $(O)/core/svgoutput.o \
  $(addprefix $(O)/x/,bezctx.o bezctx_xtrkcad.o spiro.o spiroentrypoints.o dynstring.o cJSON.o bllnhlp.o) \
  $(patsubst $(ROOT)/port/weblib/%.c,$(O)/web/%.o,$(wildcard $(ROOT)/port/weblib/*.c)) \
  $(patsubst $(SRC)/mxml/%.c,$(O)/mxml/%.o,$(filter-out %/testmxml.c,$(wildcard $(SRC)/mxml/mxml-*.c)))
LIBZIP := $(SRC)/libzip/build/lib/libzip.a

VPATH := $(X)/bin:$(X)/cornu:$(X)/dynstring:$(X)/cJSON:$(GEN)

.PHONY: all sources objs core
# Finished files are moved into place, so a running preview never sees half of one
all: $(OUT)/xtrkcad.js $(OUT)/share.data.gz
objs: $(OBJS)
core: $(CORE:%=$(O)/core/%.o)

# ---- stage 1: unpack, generate (a separate make run, see build.sh)
sources: $(B)/.sources $(LIBZIP)
$(B)/.sources: $(ROOT)/port/gen_icons.py $(ROOT)/port/mxml-config.h $(ROOT)/third_party/SHA256SUMS
	cd $(ROOT)/third_party && sha256sum -c --quiet SHA256SUMS
	mkdir -p $(SRC)/xtrkcad $(SRC)/mxml $(GEN)
	tar xjf $(ROOT)/third_party/xtrkcad-source-$(VER).tar.bz2 -C $(SRC)/xtrkcad --strip-components=1
	tar xzf $(ROOT)/third_party/mxml-3.3.1.tar.gz -C $(SRC)/mxml --strip-components=1
	cp $(ROOT)/port/mxml-config.h $(SRC)/mxml/config.h
	sed -n '/^target_sources(xtrkcad-lib/,/^)/p' $(X)/bin/CMakeLists.txt | grep -oE '[A-Za-z0-9_]+\.c\s*$$' | sed 's/\.c\s*$$//' | sort -u > $(GEN)/core.list
	sed -e 's/@CMAKE_INSTALL_PREFIX@//;s/@XTRKCAD_SHARE_INSTALL_DIR@/xtrkcad/;s/@XTRKCAD_PACKAGE@/xtrkcad/;s/@XTRKCAD_VERSION@/$(VER)-web/' \
	  -e 's/#cmakedefine XTRKCAD_CREATE_SVG 1/#define XTRKCAD_CREATE_SVG 1/;/#cmakedefine/d' $(SRC)/xtrkcad/xtrkcad-config.h.in > $(GEN)/xtrkcad-config.h
	cd $(GEN) && $(HOSTCC) -w -I$(X)/cJSON -I$(X)/bin -I. $(X)/help/genhelp.c $(X)/cJSON/cJSON.c -lm -o genhelp && ./genhelp -bh $(X)/help/genhelp.json bllnhlp.c
	cd $(GEN) && $(HOSTCC) -w -I$(X)/bin -I. $(X)/help/genmessages.c -o genmessages && ./genmessages $(X)/help/messages.in messages.but
	python3 $(ROOT)/port/gen_icons.py $(X)/bin/bitmaps $(GEN)/bitmaps $(GEN)/icons
	cp $(X)/bin/bitmaps/*.xbm $(GEN)/bitmaps/
	cd $(GEN) && $(HOSTCC) -w -DXTRKCAD_CMAKE_BUILD -I$(X)/bin -idirafter $(X)/bin/include -I$(X)/wlib/include -I$(X)/dynstring -I. \
	  $(X)/bin/cnvdsgn.c $(X)/bin/utility.c -Wl,--unresolved-symbols=ignore-all -lm -o cnvdsgn
	cd $(GEN) && for f in $(X)/bin/*.src; do ./cnvdsgn < $$f > $$(basename $$f .src).lin || exit 1; done
	touch $@

# libzip's configure step is slow, so it is only run once
$(LIBZIP): $(ROOT)/third_party/libzip-1.11.4.tar.gz
	mkdir -p $(SRC)/libzip && tar xzf $< -C $(SRC)/libzip --strip-components=1
	embuilder build zlib
	S=$$(em-config CACHE)/sysroot; cd $(SRC)/libzip && emcmake cmake -B build -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF \
	  $(foreach o,BZIP2 LZMA ZSTD OPENSSL GNUTLS MBEDTLS COMMONCRYPTO,-DENABLE_$(o)=OFF) \
	  $(foreach o,TOOLS REGRESS EXAMPLES DOC OSSFUZZ,-DBUILD_$(o)=OFF) \
	  -DZLIB_INCLUDE_DIR=$$S/include -DZLIB_LIBRARY=$$S/lib/wasm32-emscripten/libz.a > /dev/null
	cd $(SRC)/libzip && cmake --build build  # "cd" forces a shell: older makes trip over the emscripten/cmake directory on PATH
	touch $@

# ---- stage 2: compile and link
$(O)/core/%.o: %.c
	@mkdir -p $(@D)
	@echo CC $(<F); emcc $(CFLAGS) -c $< -o $@
$(O)/x/%.o: %.c
	@mkdir -p $(@D)
	@echo CC $(<F); emcc $(CFLAGS) -c $< -o $@
$(O)/web/%.o: $(ROOT)/port/weblib/%.c $(ROOT)/port/weblib/web.h
	@mkdir -p $(@D)
	@echo CC $(<F); emcc $(CFLAGS) -c $< -o $@
$(O)/mxml/%.o: $(SRC)/mxml/%.c
	@mkdir -p $(@D)
	@echo CC $(<F); emcc $(OPT) $(MAP) -w -c $< -o $@

$(OUT)/xtrkcad.js: $(OBJS) $(LIBZIP) $(ROOT)/port/weblib/library_wlib.js
	@mkdir -p $(OUT)/icons $(B)/link
	emcc $(LDFLAGS) $(OBJS) $(LIBZIP) -o $(B)/link/xtrkcad.js
	mv $(B)/link/xtrkcad.wasm $(B)/link/xtrkcad.js $(OUT)/
	cp $(GEN)/icons/* $(OUT)/icons/

# ---- run-time data: parameter files, examples, tips
$(OUT)/share.data.gz: $(ROOT)/port/pack_share.py $(B)/.sources
	@mkdir -p $(OUT)
	python3 $(ROOT)/port/pack_share.py $(X) $(B)/share.data.gz
	mv $(B)/share.data.gz $@
