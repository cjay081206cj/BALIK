import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before running this script.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function makePassword() {
  return `${randomBytes(18).toString("base64url")}A1!`;
}

async function ensureDemoUser(email, fullName, role) {
  const { data: userPage, error: listError } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listError) throw listError;

  const existingUser = userPage.users.find((user) => user.email === email);
  const password = makePassword();
  const result = existingUser
    ? await supabase.auth.admin.updateUserById(existingUser.id, {
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      })
    : await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });

  if (result.error) throw result.error;
  const user = result.data.user;
  const { error: profileError } = await supabase
    .from("profiles")
    .upsert({ id: user.id, full_name: fullName, role });
  if (profileError) throw profileError;

  return { id: user.id, email, password };
}

async function seed() {
  const student = await ensureDemoUser("student.demo@cvsu.edu.ph", "Demo Student", "user");
  const claimant = await ensureDemoUser("claimant.demo@cvsu.edu.ph", "Demo Claimant", "user");
  const admin = await ensureDemoUser("admindemo103@gmail.com", "Demo Admin", "admin");

  const { error: itemError } = await supabase.from("items").upsert([
    {
      id: "20000000-0000-4000-8000-000000000001",
      created_by: student.id,
      title: "Black water bottle",
      type: "Found",
      category: "Bottle",
      description: "Matte black insulated bottle with a small sticker near the bottom.",
      location: "Library, 2nd floor",
      item_date: "2026-11-12",
      reporter: "BALIK user",
      status: "Open",
      review_status: "approved",
    },
    {
      id: "20000000-0000-4000-8000-000000000002",
      created_by: student.id,
      title: "Blue pencil case",
      type: "Lost",
      category: "School Supplies",
      description: "Small blue fabric pencil case with a name tag inside.",
      location: "Room 204",
      item_date: "2026-11-13",
      reporter: "BALIK user",
      status: "Open",
      review_status: "approved",
    },
    {
      id: "20000000-0000-4000-8000-000000000003",
      created_by: admin.id,
      title: "Set of keys",
      type: "Found",
      category: "Personal Items",
      description: "Three silver keys with a round green keychain.",
      location: "Canteen",
      item_date: "2026-11-14",
      reporter: "BALIK user",
      status: "Open",
      review_status: "approved",
    },
  ]);
  if (itemError) throw itemError;

  const claimId = "30000000-0000-4000-8000-000000000001";
  const { error: claimError } = await supabase.from("claims").upsert({
    id: claimId,
    item_id: "20000000-0000-4000-8000-000000000001",
    claimant_id: claimant.id,
    claimant_name: "Demo Claimant",
    message: "I can identify a small scratch near the bottle cap.",
    status: "pending",
  });
  if (claimError) throw claimError;

  const { error: messageError } = await supabase.from("messages").upsert([
    {
      id: "40000000-0000-4000-8000-000000000001",
      claim_id: claimId,
      sender_id: claimant.id,
      body: "Hi, I submitted a claim for this bottle. Thanks for getting in touch.",
    },
    {
      id: "40000000-0000-4000-8000-000000000002",
      claim_id: claimId,
      sender_id: student.id,
      body: "Hello, thanks for the details. Let's arrange a safe handoff on campus.",
    },
  ]);
  if (messageError) throw messageError;

  console.log("Demo accounts created. Save these generated passwords now:");
  console.log(`User:  ${student.email}  /  ${student.password}`);
  console.log(`Claimant: ${claimant.email}  /  ${claimant.password}`);
  console.log(`Admin: ${admin.email}  /  ${admin.password}`);
  console.log("Seeded three sample item reports and a reporter-claimant conversation.");
}

seed().catch((error) => {
  console.error("Could not seed the BALIK demo:", error.message);
  process.exitCode = 1;
});
