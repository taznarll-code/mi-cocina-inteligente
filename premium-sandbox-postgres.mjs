// PostgreSQL adapter. Driver injected for tests; actual pg package required at runtime.
export async function connectSandboxDatabase(connectionString,Pool){
 const url=new URL(connectionString);
 if(!['postgres:','postgresql:'].includes(url.protocol)||url.searchParams.getAll('sslmode').length!==1||url.searchParams.get('sslmode')!=='verify-full'||!url.password)throw Error('Verified database TLS required');
 // Reject additional options which could override TLS verification.
 for(const k of url.searchParams.keys())if(k!=='sslmode')throw Error('Unexpected database option');
 if(typeof Pool!=='function')throw Error('PostgreSQL driver required');
 url.searchParams.delete('sslmode');
 const pool=new Pool({connectionString:url.href,ssl:{rejectUnauthorized:true},max:3,connectionTimeoutMillis:5000,idleTimeoutMillis:10000,statement_timeout:10000});
 try{await pool.query('select 1');return pool;}catch(e){await pool.end();throw Error('Database connection failed');}
}
