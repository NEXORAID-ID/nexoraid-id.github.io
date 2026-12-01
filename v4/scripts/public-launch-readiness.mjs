// Pure, secret-free validation of the public OAuth entry; never logs state, codes or cookies.
const callback='https://nexoraid-v4.nexoraid.workers.dev/api/auth/callback';
export function inspectOAuthEntry(status,location){
 let u=null;
 try{if(typeof location==='string')u=new URL(location);}catch{}
 const scopes=u?.searchParams.get('scope')?.split(/\s+/)||[];
 const result={status,official_discord_redirect:u?.origin==='https://discord.com'&&u.pathname==='/oauth2/authorize'&&!u.username&&!u.password,identify_scope:scopes.includes('identify'),membership_scope:scopes.includes('guilds.members.read'),pkce_s256:u?.searchParams.get('code_challenge_method')==='S256'&&/^[A-Za-z0-9_-]{43}$/.test(u?.searchParams.get('code_challenge')||''),callback_matches:u?.searchParams.get('redirect_uri')===callback,state_present:!!u?.searchParams.get('state')};
 return {...result,ok:status===303&&result.official_discord_redirect&&result.identify_scope&&result.membership_scope&&result.pkce_s256&&result.callback_matches&&result.state_present};
}
export function publicLaunchReady(report){
 return report?.match===true&&report?.public_ready===true&&report?.health?.maintenance===false&&report?.catalog?.contract_ok===true&&report?.oauth_entry?.ok===true;
}
