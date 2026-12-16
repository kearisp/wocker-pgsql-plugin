import {describe, it, expect, beforeAll, beforeEach, jest} from "@jest/globals";
import Path from "path";
import {vol} from "memfs";
import {
    ApplicationContext,
    DockerService,
    LogService,
    PluginConfigService,
    StdinService,
    StderrService,
    FILE_SYSTEM_DRIVER_KEY,
    PLUGIN_DIR_KEY,
    WOCKER_DATA_DIR_KEY
} from "@wocker/core";
import DockerModule from "@wocker/docker-module";
import DockerMockModule, {Fixtures} from "@wocker/docker-mock-module";
import {promptConfirm} from "@wocker/prompts";
import {Test} from "@wocker/testing";
import {PgSqlService} from "./PgSqlService";
import {StorageType} from "../types/StorageType";
import {PGADMIN_VOLUME} from "../env";


jest.mock("@wocker/prompts", () => ({
    ...jest.requireActual<object>("@wocker/prompts"),
    promptConfirm: jest.fn()
}));

const promptConfirmMock = promptConfirm as unknown as jest.Mock<() => Promise<boolean>>;

describe("PgSqlService", (): void => {
    const ROOT_DIR = Path.join(__dirname, "..", "..");
    const fixtures = Fixtures.fromPath(Path.join(ROOT_DIR, "fixtures"));

    let context: ApplicationContext;
    let pgSqlService: PgSqlService;

    beforeAll(async (): Promise<void> => {
        vol.reset();

        context = await Test
            .createTestingModule({
                imports: [
                    DockerModule
                ],
                providers: [
                    PgSqlService,
                    PluginConfigService,
                    {
                        provide: PLUGIN_DIR_KEY,
                        useValue: "/wocker-test/plugins/pgsql"
                    },
                    {
                        provide: "PROXY_SERVICE",
                        useValue: {
                            start: async () => undefined
                        }
                    }
                ]
            })
            .overrideProvider(FILE_SYSTEM_DRIVER_KEY).useValue(vol)
            .overrideProvider(LogService).useValue({
                info: () => undefined,
                debug: () => undefined,
                warn: () => undefined,
                error: () => undefined
            })
            .overrideModule(DockerModule).useModule(DockerMockModule.withFixtures(fixtures))
            .build();

        pgSqlService = context.get(PgSqlService);
    });

    it("should create, start, list, stop and destroy a service", async (): Promise<void> => {
        await pgSqlService.create({
            name: "test",
            user: "root",
            password: "root",
            image: "postgres:latest",
            storage: StorageType.FS,
            containerPort: 15432
        });

        expect(pgSqlService.config.hasService("test")).toBe(true);
        expect(pgSqlService.config.default).toBe("test");

        await pgSqlService.start("test");

        const service = pgSqlService.config.getService("test");

        expect(service).not.toBeNull();

        const dockerService = context.get(DockerService);

        const runningContainer = await dockerService.getContainer(service!.containerName);

        expect(runningContainer).not.toBeNull();

        const runningInspect = await runningContainer!.inspect();

        expect(runningInspect.State.Running).toBe(true);

        const list = await pgSqlService.listTable();

        expect(list).toContain("test (default)");

        await pgSqlService.stop("test");

        const stoppedContainer = await dockerService.getContainer(service!.containerName);

        expect(stoppedContainer).toBeNull();

        await pgSqlService.destroy("test", true, true);

        expect(pgSqlService.config.hasService("test")).toBe(false);
    });
});


describe("PgSqlService.uninstall", (): void => {
    const ROOT_DIR = Path.join(__dirname, "..", ".."),
          DATA_DIR = "/wocker-test",
          PLUGIN_DIR = `${DATA_DIR}/plugins/pgsql`,
          fixtures = Fixtures.fromPath(Path.join(ROOT_DIR, "fixtures"));

    let pgSqlService: PgSqlService,
        dockerService: DockerService,
        isTTY: boolean,
        volumes: Set<string>;

    const stderrService = {
        write: jest.fn((_chunk: string) => true)
    };

    beforeEach(async (): Promise<void> => {
        vol.reset();
        vol.mkdirSync(DATA_DIR, {recursive: true});
        isTTY = true;
        volumes = new Set();
        stderrService.write.mockClear();
        promptConfirmMock.mockReset();
        jest.spyOn(console, "info").mockImplementation(() => undefined);

        const context = await Test
            .createTestingModule({
                imports: [
                    DockerModule
                ],
                providers: [
                    PgSqlService,
                    PluginConfigService,
                    {
                        provide: PLUGIN_DIR_KEY,
                        useValue: PLUGIN_DIR
                    },
                    {
                        provide: "PROXY_SERVICE",
                        useValue: {
                            start: async () => undefined
                        }
                    }
                ]
            })
            .overrideProvider(FILE_SYSTEM_DRIVER_KEY).useValue(vol)
            .overrideProvider(WOCKER_DATA_DIR_KEY).useValue(DATA_DIR)
            .overrideProvider(StdinService).useValue({get isTTY() { return isTTY; }})
            .overrideProvider(StderrService).useValue(stderrService)
            .overrideProvider(LogService).useValue({
                info: () => undefined,
                debug: () => undefined,
                warn: () => undefined,
                error: () => undefined
            })
            .overrideModule(DockerModule).useModule(DockerMockModule.withFixtures(fixtures))
            .build();

        pgSqlService = context.get(PgSqlService);
        dockerService = context.get(DockerService);

        // The docker mock has no volumes.
        jest.spyOn(dockerService, "hasVolume").mockImplementation(async (name: string) => volumes.has(name));
        jest.spyOn(dockerService, "createVolume").mockImplementation(async (name: string) => {
            volumes.add(name);

            return {} as any;
        });
        jest.spyOn(dockerService, "rmVolume").mockImplementation(async (name: string) => {
            volumes.delete(name);
        });
    });

    const createAndStart = async (name: string, storage: StorageType, volume?: string): Promise<void> => {
        await pgSqlService.create({
            name,
            user: "root",
            password: "root",
            image: "postgres:latest",
            storage,
            volume,
            containerPort: 15432
        });

        await pgSqlService.start(name);

        if(storage === StorageType.FS) {
            vol.mkdirSync(`${DATA_DIR}/db/pgsql/${name}`, {recursive: true});
        }
    };

    const pluginDirExists = (): boolean => vol.existsSync(PLUGIN_DIR);

    it("should remove the plugin dir without asking when there is no data to lose", async (): Promise<void> => {
        await pgSqlService.create({
            name: "external",
            host: "db.example.com",
            user: "root",
            password: "root"
        });

        await pgSqlService.uninstall();

        expect(promptConfirmMock).not.toHaveBeenCalled();
        expect(pluginDirExists()).toBe(false);
    });

    it("should remove containers and keep the data without a TTY", async (): Promise<void> => {
        await createAndStart("fs", StorageType.FS);
        isTTY = false;

        await pgSqlService.uninstall();

        expect(await dockerService.getContainer("pgsql-fs.ws")).toBeNull();
        expect(promptConfirmMock).not.toHaveBeenCalled();
        expect(vol.existsSync(`${DATA_DIR}/db/pgsql/fs`)).toBe(true);
        expect(pluginDirExists()).toBe(true);
        expect(stderrService.write).toHaveBeenCalledWith(expect.stringContaining("PostgreSQL data is kept"));
    });

    it("should keep the data when the removal is declined", async (): Promise<void> => {
        await createAndStart("main", StorageType.VOLUME);
        promptConfirmMock.mockResolvedValue(false);

        await pgSqlService.uninstall();

        expect(promptConfirmMock).toHaveBeenCalledTimes(1);
        expect(volumes.has("wocker-pgsql-main")).toBe(true);
        expect(pluginDirExists()).toBe(true);
    });

    it("should remove default volumes, data dirs, the pgadmin volume and the plugin dir when confirmed", async (): Promise<void> => {
        await createAndStart("main", StorageType.VOLUME);
        await createAndStart("fs", StorageType.FS);
        await createAndStart("custom", StorageType.VOLUME, "my-volume");
        volumes.add(PGADMIN_VOLUME);
        promptConfirmMock.mockResolvedValue(true);

        await pgSqlService.uninstall();

        expect(volumes.has("wocker-pgsql-main")).toBe(false);
        expect(volumes.has("my-volume")).toBe(true);
        expect(volumes.has(PGADMIN_VOLUME)).toBe(false);
        expect(vol.existsSync(`${DATA_DIR}/db/pgsql/fs`)).toBe(false);
        expect(pluginDirExists()).toBe(false);
    });

    it("should ask when only backups are left", async (): Promise<void> => {
        vol.mkdirSync(`${PLUGIN_DIR}/dump/main/app`, {recursive: true});
        vol.writeFileSync(`${PLUGIN_DIR}/dump/main/app/backup.sql`, "");
        promptConfirmMock.mockResolvedValue(true);

        await pgSqlService.uninstall();

        expect(promptConfirmMock).toHaveBeenCalledTimes(1);
        expect(pluginDirExists()).toBe(false);
    });
});
