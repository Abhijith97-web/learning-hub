# Phase 3: dashboard and navigation
No database changes and no Supabase settings to change.

## Update the site
1. Extract the update zip.
2. In the GitHub repository choose **Add file > Upload files**.
3. Drag in everything inside the extracted `learning-hub` folder (the folders too) and commit.
4. Wait a few minutes, then reload the site with **Ctrl+F5**.

`js/views/home.js` is no longer used. You may delete it on GitHub.

## Live tests
| # | Do this | Expected |
| --- | --- | --- |
| 1 | Open the dashboard with no courses | Zeros, streak "–", short empty messages |
| 2 | Run `tests/manual/phase3_sample_data.sql` with your email, reload | Enrolled 1, In progress 1, Study time 2 h 15 min, streak 2 days, overall 40% |
| 3 | Look at deadlines and recent activity | One deadline "10 days left"; three sessions |
| 4 | Open each menu item on PC and phone | Menu works; unbuilt pages say which phase they arrive in |
| 5 | Run `phase3_sample_remove.sql`, reload | Back to zeros |

## Undo
Revert the upload commit on GitHub.
