QT += core gui qml network testlib
CONFIG += c++17 testcase
TARGET = hugz_tests
TEMPLATE = app

INCLUDEPATH += ../src

HEADERS += \
    ../src/openrouter.h \
    ../src/api.h \
    ../src/session.h \
    ../src/localfiles.h \
    ../src/claudecode.h

SOURCES += \
    hugz_tests.cpp \
    ../src/openrouter.cpp \
    ../src/api.cpp \
    ../src/session.cpp \
    ../src/localfiles.cpp \
    ../src/claudecode.cpp

macx: QMAKE_CXXFLAGS += -Wno-error=implicit-function-declaration
