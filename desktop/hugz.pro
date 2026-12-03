QT += core gui qml quick quickcontrols2 network svg

CONFIG += c++17 release
TARGET = hugz
TEMPLATE = app

DEFINES += HUGZ_DEFAULT_URL=\\\"$$(HUGZ_URL)\\\" \
           HUGZ_SUPABASE_URL=\\\"$$(HUGZ_SUPABASE_URL)\\\" \
           HUGZ_SUPABASE_KEY=\\\"$$(HUGZ_SUPABASE_KEY)\\\"

HEADERS += \
    src/openrouter.h \
    src/api.h \
    src/session.h \
    src/theme.h \
    src/localfiles.h \
    src/claudecode.h

SOURCES += \
    src/openrouter.cpp \
    src/main.cpp \
    src/api.cpp \
    src/session.cpp \
    src/theme.cpp \
    src/localfiles.cpp \
    src/claudecode.cpp

RESOURCES += src/resources.qrc

macx: QMAKE_CXXFLAGS += -Wno-error=implicit-function-declaration
