const { PrismaClient } = require('@prisma/client');

const database = new PrismaClient();

async function main() {
    try {
        // حذف جميع الفئات القديمة
        await database.category.deleteMany();

        await database.category.createMany({
            data: [
                { name: "Management & Leadership" },
                { name: "Technical & IT" },
                { name: "HSE (Health Safety Environment)" },
                { name: "Finance & Accounting" },
                { name: "HR & People Development" },
                { name: "Quality & Compliance" },
            ],
        });

    } catch (error) {
        console.error("Error seeding the database categories", error);
    } finally {
        await database.$disconnect();
    }
}

main();
