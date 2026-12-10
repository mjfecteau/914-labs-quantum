// A small parameterized-query adapter over the platform's private SQLite store.
export class SqlDatabase {
 constructor(storage){this.storage=storage;}
 prepare(sql){const storage=this.storage;let values=[];
  const statement={bind(...v){values=v;return statement;},all(){return {results:storage.sql.exec(sql,...values).toArray()};},first(){return statement.all().results[0]||null;},run(){const results=statement.all().results;const n=storage.sql.exec('SELECT changes() AS n').toArray()[0].n;return {results,meta:{changes:n}};}};return statement;
 }
 batch(statements){return this.storage.transactionSync(()=>statements.map(s=>s.run()));}
}
