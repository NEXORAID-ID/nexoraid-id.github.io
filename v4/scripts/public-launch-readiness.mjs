// Pure, secret-free validation of the public OAuth entry; never logs state, codes or cookies.
const callback='https://nexoraid-v4.nexoraid.workers.dev/api/auth/callback';
export function inspectOAuthEntry(status,location){
 let u=null;
 try{if(typeof location==='string')u=new URL(location);}catch{}
 const scopes=u?.searchParams.get('scope')?.split(/\s+/)||[];
 const result={status,official_discord_redirect:u?.origin==='https://discord.com'&&u.pathname==='/oauth2/authorize'&&!u.username&&!u.password,identify_scope:scopes.includes('identify'),membership_scope:scopes.includes('guilds.members.read'),pkce_s256:u?.searchParams.get('code_challenge_method')==='S256'&&/^[A-Za-z0-9_-]{43}$/.test(u?.searchParams.get('code_challenge')||''),callback_matches:u?.searchParams.get('redirect_uri')===callback,state_present:!!u?.searchParams.get('state')};
 const params=u?.searchParams;
 const required=['client_id','response_type','scope','state','redirect_uri','code_challenge','code_challenge_method'];
 const unambiguous=!!params&&required.every(k=>params.getAll(k).length===1);
 const client_ok=/^\d{17,20}$/.test(params?.get('client_id')||'');
 const response_type_ok=params?.get('response_type')==='code';
 const exact_scopes=scopes.length===2&&result.identify_scope&&result.membership_scope;
 const state_ok=!!params?.get('state')?.trim();
 return {...result,unambiguous,client_ok,response_type_ok,exact_scopes,ok:status===303&&result.official_discord_redirect&&!u?.hash&&unambiguous&&client_ok&&response_type_ok&&exact_scopes&&result.pkce_s256&&result.callback_matches&&state_ok};
}
export function publicLaunchReady(report){
 const health=report?.health;
 // Strict public launch must match the candidate migration count and intended enabled features.
 // A SHA match alone cannot establish that checkout, cart, and dispatch are enabled.
 return report?.http_status===200&&report?.match===true&&report?.public_ready===true&&report?.migration_inventory_verified===true&&health?.database_configured===true&&health.database_ready===true&&health.login_configured===true&&health.maintenance===false&&Number.isInteger(report.expected_schema)&&report.expected_schema>0&&health.schema===report.expected_schema&&health.random_assignment_exclusive===true&&health.auto_fixed_invoice===true&&health.direct_checkout===true&&health.shared_cart===true&&(health.schema<29||health.seller_finance_enabled===true)&&report?.catalog?.contract_ok===true&&report?.oauth_entry?.ok===true;
}

// PRs collect observations only: their base may be stale while main deploys.
// A maintenance denial is a valid diagnostic observation, never a launch pass.
export function diagnosticProbeReady(report){
 const h=report?.health;
 if(report?.http_status!==200||h?.database_configured!==true||h?.database_ready!==true||h?.login_configured!==true||!Number.isInteger(h.schema)||h.schema<18||report?.catalog?.contract_ok!==true)return false;
 return h.maintenance===true?report?.oauth_entry?.status===503:h.maintenance===false&&report?.oauth_entry?.ok===true;
}
