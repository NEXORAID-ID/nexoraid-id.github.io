// Passenger startup file. Register application outside public_html.
import('./server.mjs').then(m=>m.start()).catch(()=>{console.error('NEXORAID startup failed; check private configuration and database');process.exit(1);});
