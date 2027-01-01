#!/bin/zsh
cd ${0:h}/..; /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc srd.js rules.js story.js test/rules_test.js
