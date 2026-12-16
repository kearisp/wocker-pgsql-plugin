import {
    Plugin,
    PluginConfigService,
    OnPluginUninstall
} from "@wocker/core";
import {PgSqlController} from "./controllers/PgSqlController";
import {PgSqlService} from "./services/PgSqlService";


@Plugin({
    name: "pgsql",
    controllers: [PgSqlController],
    providers: [
        PluginConfigService,
        PgSqlService
    ]
})
export default class PgSqlModule implements OnPluginUninstall {
    public constructor(
        protected readonly pgSqlService: PgSqlService
    ) {}

    public async onPluginUninstall(): Promise<void> {
        await this.pgSqlService.uninstall();
    }
}
