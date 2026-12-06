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
 const health=report?.health;
 // Strict public launch must match the candidate migration count and intended enabled features.
 // A SHA match alone cannot establish that checkout, cart, and dispatch are enabled.
 return report?.match===true&&report?.public_ready===true&&health?.maintenance===false&&Number.isInteger(report.expected_schema)&&report.expected_schema>0&&health.schema===report.expected_schema&&health.random_assignment_exclusive===true&&health.auto_fixed_invoice===true&&health.direct_checkout===true&&health.shared_cart===true&&(health.schema<29||health.seller_finance_enabled===true)&&report?.catalog?.contract_ok===true&&report?.oauth_entry?.ok===true;
}

// PRs collect observations only: their base may be stale while main deploys.
// A maintenance denial is a valid diagnostic observation, never a launch pass.
export function diagnosticProbeReady(report){
 const h=report?.health;
 if(report?.http_status!==200||!h?.database_configured||!h?.database_ready||!h?.login_configured||!Number.isInteger(h.schema)||report?.catalog?.contract_ok!==true)return false;
 return h.maintenance===true?report?.oauth_entry?.status===503:h.maintenance===false&&report?.oauth_entry?.ok===true;
}
