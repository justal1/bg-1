#!/bin/zsh
cd ${0:h}; echo "On this Mac:        http://localhost:8801"; echo "On the same Wi-Fi:  http://$(ipconfig getifaddr en0 || ipconfig getifaddr en1):8801"; python3 -m http.server 8801
