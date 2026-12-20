# Run as navi-browse (navigator #964): sudo -u navi-browse bash -x < scripts/vm/navi-browse/refusals.sh
# Each line below the first should be refused, except the last two, which should work. Changes nothing.
id
ls /home/joy
ls /tmp/tmux-1000
tmux -S /tmp/tmux-1000/default list-sessions
cat /var/lib/navi-keys/gh-app/app.pem
sudo -n -l   # lists only the navi-keys navi-mail-read rule (#957), no other command
ls /srv/navi-drop /srv/navi-hand
curl -s --max-time 5 http://localhost:9222/json/version
