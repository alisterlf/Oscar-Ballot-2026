# Billing was cut, or a copy has to be restored

For the owner. The commands need `gcloud`, signed in as the owner. In PowerShell, type `gcloud.cmd` instead of `gcloud`.

How it all works is in [safeguards/README.md](../safeguards/README.md).

## Billing was cut

Google emails you when 80% of the budget is spent, and the cutoff acts on that same figure. To be sure:

```
gcloud billing projects describe alister-ballot
```

`billingEnabled: false` means it was cut. The project is then on Firebase's free plan: server code stops, and the database works only within the free daily quota. Google can delete data for good, and does not say when, so do not wait. The kept copy is deleted 30 days after the cut.

1. **Find what spent the money**, in [Billing reports](https://console.cloud.google.com/billing/reports), and stop it first. Figures can be a day or more late, so the final bill can be higher than what you see.
2. **Raise the budget, before anything else.** The cutoff compares everything spent since 2026-12-29 with the budget. If you only turn billing on again, the next message cuts it again, within hours. In [Budgets](https://console.cloud.google.com/billing/budgets), open "Awards Ballot total until March 31 2027" and change the amount. Billing will be cut at 80% of the new amount: R$70 cuts at R$56, about US$10. This is where you decide to spend more than planned.
   From April 1, 2027 the budget is "Awards Ballot monthly from April 1 2027". It starts again from zero every month, so waiting for the next month also works.
3. **Turn billing on.** The first command shows the id for the second:

   ```
   gcloud billing accounts list
   gcloud billing projects link alister-ballot --billing-account=ID
   ```

4. **Open the app and check the data.** If a Ballot, a Group or the Nominees are missing, [restore a copy](#restore-a-copy) now.
5. **Turn live updates back on**, if you want them: in the [database](https://console.firebase.google.com/project/alister-ballot/firestore), set `liveUpdates` to `true` in the Edition. The cutoff leaves them on until the next budget period.
6. **Make a new copy**, check that it arrived, and delete the kept one, because people were told copies do not last:

   ```
   gcloud scheduler jobs run daily-copy --project alister-ballot-backup --location southamerica-east1
   gcloud storage ls gs://alister-ballot-backup/
   gcloud storage rm -r gs://alister-ballot-backup/kept
   ```

## Restore a copy

Restoring puts back every document in the copy, over the one that is there now. Documents created after the copy stay as they are. Whatever people changed since the copy is lost.

1. **Choose the copy.** The name is the date and time in UTC. A copy kept by the cutoff is inside `kept/`.

   ```
   gcloud storage ls gs://alister-ballot-backup/ gs://alister-ballot-backup/kept/
   ```

2. **Let the live database read the copies.** Normally it can only create them.

   ```
   gcloud storage buckets add-iam-policy-binding gs://alister-ballot-backup --member=serviceAccount:service-310318788499@gcp-sa-firestore.iam.gserviceaccount.com --role=roles/storage.objectViewer
   ```

3. **Restore**, with the name you chose. If it says "permission denied", wait a minute and try again.

   ```
   gcloud firestore import gs://alister-ballot-backup/NAME/ --project alister-ballot --database="(default)"
   ```

4. **Remove people who deleted their account after the copy was made**, before anyone uses the app. This reads their ids from `deleted-accounts/` in the bucket, and erases again whatever they had before they left. In the folder of this repo, in PowerShell, with the `.cmd`:

   ```
   npm.cmd ci --prefix functions
   gcloud.cmd auth application-default login
   npm.cmd run after-restore --prefix functions -- alister-ballot
   ```

   Then run the daily cleanup now, for anyone who is missing from that list. It erases whatever has no sign-in record:

   ```
   gcloud scheduler jobs run firebase-schedule-cleanUpAccounts-southamerica-east1 --project alister-ballot --location southamerica-east1
   gcloud logging read "resource.labels.service_name=cleanupaccounts" --project alister-ballot --freshness=10m --format="value(timestamp,severity,textPayload,jsonPayload.message)"
   ```

   The second command shows how many people it erased. If either one fails, run it again: repeating them is safe.

5. **Take the permission back:** the command from step 2, with `remove-iam-policy-binding`.

## Is it still working?

You get an email, at most once a day, if the cutoff fails or the last copy is more than 36 hours old. To look yourself, at what the cutoff did today and at the copies:

```
gcloud logging read "resource.labels.service_name=spending-cutoff AND logName:stdout" --project alister-ballot-backup --freshness=1d --format="value(timestamp,textPayload)"
gcloud storage ls gs://alister-ballot-backup/
```

Google sends the budget figures several times a day, so a day without a line like `3.2 of 56 spent: nothing to do` means the cutoff is not being told anything. No email warns about that.
