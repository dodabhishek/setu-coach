# RBAC

| Capability          | Super-admin |            Coach |               TA |  Student |
| ------------------- | ----------: | ---------------: | ---------------: | -------: |
| Manage roles        |         Yes |               No |               No |       No |
| Publish content     |         Yes |     Draft/review |               No |       No |
| Manage sessions     |         Yes |              Yes | Assigned cohorts |       No |
| Review submissions  |         Yes |              Yes | Assigned cohorts | Own only |
| Finalize grades     |         Yes |              Yes |               No |       No |
| View scorecard      |         All | Assigned cohorts | Assigned cohorts | Own only |
| Revoke certificates |         Yes |               No |               No |       No |

Authorization must be enforced server-side and supplemented by database row-level policies where direct
database access is possible.
