<style>
/* Shared admin shell: sidebar navigation used by the admin and the reviewer menus */
.admin-nav{display:grid;gap:2px}
.admin-nav .nav-group{margin:18px 12px 6px;font:700 12px/1.4 Cairo,Tahoma,sans-serif;color:#8a937f;letter-spacing:0}
.admin-nav .nav-group:first-child{margin-top:4px}
.admin-nav .nav-item{position:relative;display:flex;align-items:center;gap:11px;min-height:40px;padding:7px 12px;border:0;border-radius:9px;color:#4a5543;background:transparent;text-decoration:none;font:600 14.5px/1.4 Cairo,Tahoma,sans-serif;box-shadow:none;transition:background .15s,color .15s}
.admin-nav .nav-item .ico{flex:none;width:19px;height:19px;color:#8f9a84;transition:color .15s}
.admin-nav .nav-item:hover{background:#f3f6ee;color:#1e2918}.admin-nav .nav-item:hover .ico{color:#5f8f1f}
.admin-nav .nav-item[aria-current]{background:#eef4e2;color:#3f6510;font-weight:700;box-shadow:none}
.admin-nav .nav-item[aria-current] .ico{color:#5f8f1f}
.admin-nav .nav-badge{margin-inline-start:auto;min-width:22px;height:22px;padding:0 7px;display:inline-grid;place-items:center;border-radius:999px;background:#e9a800;color:#2b2100;font:600 12px/1 Plex,Cairo,Tahoma,sans-serif;font-variant-numeric:tabular-nums}
</style>
