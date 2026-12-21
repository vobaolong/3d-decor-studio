use libsql::{Builder, Connection, Database};
use std::{env, path::PathBuf};

pub async fn connect_local_or_turso() -> Result<(Database, Connection), libsql::Error> {
    let database = match env::var("TURSO_DATABASE_URL") {
        Ok(url) if !url.is_empty() => {
            Builder::new_remote(url, env::var("TURSO_AUTH_TOKEN").unwrap_or_default())
                .build()
                .await?
        }
        _ => {
            Builder::new_local(PathBuf::from("local_dev.db"))
                .build()
                .await?
        }
    };
    let connection = database.connect()?;
    connection
        .execute_batch(include_str!("../migrations/0001_init.sql"))
        .await?;
    Ok((database, connection))
}
