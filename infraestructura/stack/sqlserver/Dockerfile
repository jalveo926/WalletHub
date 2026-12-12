FROM mcr.microsoft.com/mssql/server:2022-latest

COPY sql-entrypoint.sh /usr/local/bin/wallethub-sql-entrypoint.sh

ENTRYPOINT ["/bin/bash", "/usr/local/bin/wallethub-sql-entrypoint.sh"]
CMD ["/opt/mssql/bin/sqlservr"]