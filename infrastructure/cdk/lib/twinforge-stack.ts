import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as apigatewayv2 from 'aws-cdk-lib/aws-apigatewayv2';
import * as apigatewayv2Integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as iot from 'aws-cdk-lib/aws-iot';
import * as iottwinmaker from 'aws-cdk-lib/aws-iottwinmaker';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as lambdaNodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';

export class TwinForgeStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const lambdaRoot = path.resolve(currentDir, '../../lambda');
    const lockFile = path.resolve(currentDir, '../../../package-lock.json');

    // 1. Cognito User Pool & RBAC Groups (ADMIN, OPERATOR, VIEWER)
    const userPool = new cognito.UserPool(this, 'TwinForgeUserPool', {
      userPoolName: 'TwinForgeUsers',
      selfSignUpEnabled: false,
      signInAliases: { username: true, email: true },
      passwordPolicy: { minLength: 8, requireDigits: true, requireUppercase: true },
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const userPoolClient = userPool.addClient('TwinForgeWebClient', {
      authFlows: { userPassword: true, userSrp: true },
      generateSecret: false,
    });

    for (const groupName of ['ADMIN', 'OPERATOR', 'VIEWER']) {
      new cognito.CfnUserPoolGroup(this, `Group${groupName}`, {
        userPoolId: userPool.userPoolId,
        groupName,
      });
    }

    // 2. DynamoDB Tables
    const boxesTable = new dynamodb.Table(this, 'BoxesTable', {
      tableName: 'TwinForge_Boxes',
      partitionKey: { name: 'boxId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    });
    boxesTable.addGlobalSecondaryIndex({
      indexName: 'status-index',
      partitionKey: { name: 'status', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'updatedAt', type: dynamodb.AttributeType.NUMBER },
    });

    const batchesTable = new dynamodb.Table(this, 'BatchesTable', {
      tableName: 'TwinForge_Batches',
      partitionKey: { name: 'batchId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    });
    batchesTable.addGlobalSecondaryIndex({
      indexName: 'status-color-index',
      partitionKey: { name: 'status', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'color', type: dynamodb.AttributeType.STRING },
    });

    const missionsTable = new dynamodb.Table(this, 'TruckMissionsTable', {
      tableName: 'TwinForge_TruckMissions',
      partitionKey: { name: 'missionId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    });

    const stateTable = new dynamodb.Table(this, 'FactoryStateTable', {
      tableName: 'TwinForge_FactoryState',
      partitionKey: { name: 'factoryId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    });

    const configTable = new dynamodb.Table(this, 'FactoryConfigTable', {
      tableName: 'TwinForge_FactoryConfig',
      partitionKey: { name: 'configKey', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    });

    const auditTable = new dynamodb.Table(this, 'AuditLogsTable', {
      tableName: 'TwinForge_AuditLogs',
      partitionKey: { name: 'auditId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    });

    const wsConnectionsTable = new dynamodb.Table(this, 'WsConnectionsTable', {
      tableName: 'TwinForge_WsConnections',
      partitionKey: { name: 'connectionId', type: dynamodb.AttributeType.STRING },
      timeToLiveAttribute: 'ttlEpochSec',
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    });

    // 3. EventBridge Event Bus
    const eventBus = new events.EventBus(this, 'TwinForgeEventBus', {
      eventBusName: 'twinforge-events',
    });

    const commonEnv = {
      BOXES_TABLE: boxesTable.tableName,
      BATCHES_TABLE: batchesTable.tableName,
      MISSIONS_TABLE: missionsTable.tableName,
      STATE_TABLE: stateTable.tableName,
      CONFIG_TABLE: configTable.tableName,
      AUDIT_TABLE: auditTable.tableName,
      WS_CONNECTIONS_TABLE: wsConnectionsTable.tableName,
      EVENT_BUS_NAME: eventBus.eventBusName,
    };

    const makeFn = (
      fnId: string,
      folder: string,
      extraEnv: Record<string, string> = {},
      fnOverrides: Partial<lambdaNodejs.NodejsFunctionProps> = {}
    ) =>
      new lambdaNodejs.NodejsFunction(this, fnId, {
        runtime: lambda.Runtime.NODEJS_24_X,
        entry: path.join(lambdaRoot, folder, 'index.ts'),
        handler: 'handler',
        depsLockFilePath: lockFile,
        timeout: cdk.Duration.seconds(15),
        bundling: {
          mainFields: ['module', 'main'],
          target: 'node22',
        },
        environment: { ...commonEnv, ...extraEnv },
        ...fnOverrides,
      });

    const simulatorRunnerName = 'TwinForge-SimulatorRunner';
    const simulatorRunnerArn = cdk.Stack.of(this).formatArn({
      service: 'lambda',
      resource: 'function',
      arnFormat: cdk.ArnFormat.COLON_RESOURCE_NAME,
      resourceName: simulatorRunnerName,
    });

    // 4. Lambda Functions
    const colorDetectFn = makeFn('ColorDetectLambda', 'color-detect');
    const batchManagerFn = makeFn('BatchManagerLambda', 'batch-manager');
    const routeEnergyFn = makeFn('RouteEnergyLambda', 'route-energy');
    const dispatchTruckFn = makeFn('DispatchTruckLambda', 'dispatch-truck');
    const failureHandlerFn = makeFn('FailureHandlerLambda', 'failure-handler');
    const commandHandlerFn = makeFn(
      'CommandHandlerLambda',
      'command-handler',
      {
        SIMULATOR_RUNNER_FN: simulatorRunnerName,
      },
      {
        memorySize: 256,
      }
    );
    const telemetryIngestFn = makeFn('TelemetryIngestLambda', 'telemetry-ingest');
    const wsConnectionFn = makeFn('WsConnectionLambda', 'ws-connection', {
      SIMULATOR_RUNNER_FN: simulatorRunnerName,
    });
    const twinMakerConnectorFn = makeFn('TwinMakerConnectorLambda', 'twinmaker-connector');
    const simulatorRunnerFn = makeFn(
      'SimulatorRunnerLambda',
      'simulator-runner',
      {
        CHUNK_DURATION_MS: '240000',
        TICK_INTERVAL_MS: '1000',
      },
      {
        functionName: simulatorRunnerName,
        timeout: cdk.Duration.minutes(6),
        memorySize: 256,
      }
    );

    boxesTable.grantReadWriteData(colorDetectFn);
    boxesTable.grantReadWriteData(batchManagerFn);
    batchesTable.grantReadWriteData(batchManagerFn);
    batchesTable.grantReadWriteData(dispatchTruckFn);
    batchesTable.grantReadWriteData(failureHandlerFn);
    batchesTable.grantReadData(commandHandlerFn);
    missionsTable.grantReadWriteData(dispatchTruckFn);
    stateTable.grantReadWriteData(telemetryIngestFn);
    stateTable.grantReadWriteData(commandHandlerFn);
    stateTable.grantReadData(wsConnectionFn);
    stateTable.grantReadWriteData(simulatorRunnerFn);
    stateTable.grantReadData(routeEnergyFn);
    stateTable.grantReadData(twinMakerConnectorFn);
    configTable.grantReadWriteData(commandHandlerFn);
    configTable.grantReadData(wsConnectionFn);
    configTable.grantReadWriteData(simulatorRunnerFn);
    auditTable.grantReadWriteData(commandHandlerFn);
    auditTable.grantReadWriteData(failureHandlerFn);
    wsConnectionsTable.grantReadWriteData(wsConnectionFn);
    wsConnectionsTable.grantReadWriteData(telemetryIngestFn);
    wsConnectionsTable.grantReadWriteData(simulatorRunnerFn);

    eventBus.grantPutEventsTo(colorDetectFn);
    eventBus.grantPutEventsTo(batchManagerFn);
    eventBus.grantPutEventsTo(telemetryIngestFn);
    eventBus.grantPutEventsTo(simulatorRunnerFn);

    const invokeSimulatorPolicy = new iam.PolicyStatement({
      actions: ['lambda:InvokeFunction'],
      resources: [simulatorRunnerArn],
    });
    commandHandlerFn.addToRolePolicy(invokeSimulatorPolicy);
    wsConnectionFn.addToRolePolicy(invokeSimulatorPolicy);
    simulatorRunnerFn.addToRolePolicy(invokeSimulatorPolicy);

    for (const fn of [dispatchTruckFn, failureHandlerFn, commandHandlerFn]) {
      fn.addToRolePolicy(
        new iam.PolicyStatement({
          actions: ['iot:Publish', 'iot:UpdateThingShadow', 'iot:GetThingShadow'],
          resources: ['*'],
        })
      );
    }

    telemetryIngestFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['iotsitewise:BatchPutAssetPropertyValue'],
        resources: ['*'],
      })
    );

    // 5. Step Functions Workflow (Sorting -> Batching -> Route & Energy -> Dispatch / Charge / Failure)
    const rawAsl = fs.readFileSync(
      path.resolve(currentDir, '../../step-functions/sorting-delivery-workflow.asl.json'),
      'utf-8'
    );
    const substitutedAsl = rawAsl
      .replace(/\$\{ColorDetectLambdaArn\}/g, colorDetectFn.functionArn)
      .replace(/\$\{BatchManagerLambdaArn\}/g, batchManagerFn.functionArn)
      .replace(/\$\{RouteEnergyLambdaArn\}/g, routeEnergyFn.functionArn)
      .replace(/\$\{DispatchTruckLambdaArn\}/g, dispatchTruckFn.functionArn)
      .replace(/\$\{FailureHandlerLambdaArn\}/g, failureHandlerFn.functionArn);

    const workflow = new sfn.StateMachine(this, 'SortingDeliveryWorkflow', {
      stateMachineName: 'TwinForge-SortingDeliveryWorkflow',
      definitionBody: sfn.DefinitionBody.fromString(substitutedAsl),
      timeout: cdk.Duration.minutes(5),
    });

    for (const fn of [colorDetectFn, batchManagerFn, routeEnergyFn, dispatchTruckFn, failureHandlerFn]) {
      fn.grantInvoke(workflow);
    }

    // 6. EventBridge Rules
    new events.Rule(this, 'BoxScannedRule', {
      eventBus,
      ruleName: 'twinforge-box-scanned-workflow',
      eventPattern: { detailType: ['BoxScanned'] },
      targets: [new targets.SfnStateMachine(workflow)],
    });

    new events.Rule(this, 'FaultEventsRule', {
      eventBus,
      ruleName: 'twinforge-fault-alerts',
      eventPattern: { detailType: ['MachineFault', 'ObstacleDetected', 'LowBattery', 'BoxRejected'] },
      targets: [new targets.LambdaFunction(failureHandlerFn)],
    });

    // 7. AWS IoT Core Things & Topic Rules
    for (const thingName of ['conveyor-main', 'scanner-rgb-01', 'loader-arm-01', 'agv-truck-01', 'charger-01']) {
      new iot.CfnThing(this, `Thing-${thingName}`, { thingName });
    }

    const telemetryRule = new iot.CfnTopicRule(this, 'TelemetryIngestRule', {
      ruleName: 'twinforge_telemetry_ingest',
      topicRulePayload: {
        awsIotSqlVersion: '2016-03-23',
        sql: "SELECT *, topic() AS topic FROM 'twinforge/#'",
        actions: [{ lambda: { functionArn: telemetryIngestFn.functionArn } }],
      },
    });
    telemetryIngestFn.addPermission('AllowIoTRuleInvoke', {
      principal: new iam.ServicePrincipal('iot.amazonaws.com'),
      sourceArn: telemetryRule.attrArn,
    });

    // 8. API Gateway REST (Cognito Authorized) + WebSocket API
    const restApi = new apigateway.RestApi(this, 'TwinForgeRestApi', {
      restApiName: 'TwinForgeRestApi',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type', 'Authorization'],
      },
    });

    const authorizer = new apigateway.CognitoUserPoolsAuthorizer(this, 'CognitoAuthorizer', {
      cognitoUserPools: [userPool],
    });

    const apiV1 = restApi.root.addResource('api').addResource('v1');
    const cmdIntegration = new apigateway.LambdaIntegration(commandHandlerFn);
    const authOpts: apigateway.MethodOptions = {
      authorizer,
      authorizationType: apigateway.AuthorizationType.COGNITO,
    };

    for (const [resName, method] of [
      ['state', 'GET'],
      ['batches', 'GET'],
      ['alerts', 'GET'],
      ['commands', 'POST'],
    ] as const) {
      apiV1.addResource(resName).addMethod(method, cmdIntegration, authOpts);
    }

    const gatewayCorsHeaders = {
      'Access-Control-Allow-Origin': "'*'",
      'Access-Control-Allow-Headers': "'Content-Type,Authorization'",
    };
    restApi.addGatewayResponse('Default4xxCors', {
      type: apigateway.ResponseType.DEFAULT_4XX,
      responseHeaders: gatewayCorsHeaders,
    });
    restApi.addGatewayResponse('Default5xxCors', {
      type: apigateway.ResponseType.DEFAULT_5XX,
      responseHeaders: gatewayCorsHeaders,
    });

    const wsApi = new apigatewayv2.WebSocketApi(this, 'TwinForgeWsApi', {
      apiName: 'TwinForgeWsApi',
      connectRouteOptions: {
        integration: new apigatewayv2Integrations.WebSocketLambdaIntegration('WsConnect', wsConnectionFn),
      },
      disconnectRouteOptions: {
        integration: new apigatewayv2Integrations.WebSocketLambdaIntegration('WsDisconnect', wsConnectionFn),
      },
    });
    const wsStage = new apigatewayv2.WebSocketStage(this, 'TwinForgeWsProdStage', {
      webSocketApi: wsApi,
      stageName: 'prod',
      autoDeploy: true,
    });
    telemetryIngestFn.addEnvironment('WS_MANAGEMENT_ENDPOINT', wsStage.callbackUrl);
    wsApi.grantManageConnections(telemetryIngestFn);
    simulatorRunnerFn.addEnvironment('WS_MANAGEMENT_ENDPOINT', wsStage.callbackUrl);
    wsApi.grantManageConnections(simulatorRunnerFn);

    // 9. S3 + AWS IoT TwinMaker Workspace, Component Type & Entities (Phase 5 & 6)
    const twinAssetsBucket = new s3.Bucket(this, 'TwinMakerAssetsBucket', {
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const twinMakerRole = new iam.Role(this, 'TwinMakerRole', {
      assumedBy: new iam.ServicePrincipal('iottwinmaker.amazonaws.com'),
    });
    twinAssetsBucket.grantReadWrite(twinMakerRole);
    twinMakerConnectorFn.grantInvoke(twinMakerRole);

    const workspace = new iottwinmaker.CfnWorkspace(this, 'TwinForgeWorkspace', {
      workspaceId: 'TwinForge',
      role: twinMakerRole.roleArn,
      s3Location: twinAssetsBucket.bucketArn,
    });
    workspace.node.addDependency(twinMakerRole);

    const componentType = new iottwinmaker.CfnComponentType(this, 'TwinMakerTelemetryComponentType', {
      workspaceId: workspace.workspaceId,
      componentTypeId: 'com.twinforge.dynamodb.telemetry',
      description: 'Reads live TwinForge factory state from DynamoDB via TwinMakerConnectorLambda',
      functions: {
        dataReader: {
          implementedBy: {
            lambda: { arn: twinMakerConnectorFn.functionArn },
          },
        },
      },
      propertyDefinitions: {
        status: { dataType: { type: 'STRING' } },
        speedMetersPerSec: { dataType: { type: 'DOUBLE' } },
        motorTempC: { dataType: { type: 'DOUBLE' } },
        batteryPct: { dataType: { type: 'DOUBLE' } },
        currentDestination: { dataType: { type: 'STRING' } },
        totalDelivered: { dataType: { type: 'INTEGER' } },
      },
    });
    componentType.node.addDependency(workspace);

    const factoryRootEntity = new iottwinmaker.CfnEntity(this, 'TwinEntityFactory', {
      workspaceId: workspace.workspaceId,
      entityId: 'twinforge-factory',
      entityName: 'TwinForge Warehouse',
      components: {
        Telemetry: { componentTypeId: componentType.componentTypeId },
      },
    });
    factoryRootEntity.node.addDependency(componentType);

    for (const [idSuffix, entityId, entityName] of [
      ['Conveyor', 'conveyor-main', 'Main Sorting Conveyor'],
      ['Scanner', 'scanner-rgb-01', 'Optical RGB Scanner Gantry'],
      ['Loader', 'loader-arm-01', 'Automated Loading Arm'],
      ['Truck', 'agv-truck-01', 'AGV-Titan 01'],
      ['Charger', 'charger-01', 'Inductive AGV Charging Bay'],
      ['RedZone', 'RED_ZONE', 'Red Storage Zone'],
      ['BlueZone', 'BLUE_ZONE', 'Blue Storage Zone'],
      ['GreenZone', 'GREEN_ZONE', 'Green Storage Zone'],
      ['YellowZone', 'YELLOW_ZONE', 'Yellow Storage Zone'],
    ] as const) {
      const entity = new iottwinmaker.CfnEntity(this, `TwinEntity${idSuffix}`, {
        workspaceId: workspace.workspaceId,
        entityId,
        entityName,
        parentEntityId: factoryRootEntity.entityId,
        components: {
          Telemetry: { componentTypeId: componentType.componentTypeId },
        },
      });
      entity.node.addDependency(factoryRootEntity);
    }

    // 10. Phase 6: CloudWatch Operations Dashboard & Alarms
    const dashboard = new cloudwatch.Dashboard(this, 'TwinForgeDashboard', {
      dashboardName: 'TwinForge-Operations-Dashboard',
    });
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'Lambda Invocations & Errors',
        left: [
          commandHandlerFn.metricInvocations(),
          telemetryIngestFn.metricInvocations(),
          colorDetectFn.metricInvocations(),
        ],
        right: [
          commandHandlerFn.metricErrors(),
          telemetryIngestFn.metricErrors(),
          failureHandlerFn.metricErrors(),
        ],
      }),
      new cloudwatch.GraphWidget({
        title: 'Step Functions Sorting & Delivery Workflow',
        left: [workflow.metricStarted(), workflow.metricSucceeded()],
        right: [workflow.metricFailed(), workflow.metricTimedOut()],
      }),
      new cloudwatch.GraphWidget({
        title: 'API Gateway Traffic & 5XX Errors',
        left: [restApi.metricCount()],
        right: [restApi.metricServerError(), restApi.metricClientError()],
      })
    );

    new cloudwatch.Alarm(this, 'TelemetryLambdaErrorAlarm', {
      alarmName: 'TwinForge-TelemetryIngest-Errors',
      metric: telemetryIngestFn.metricErrors({ period: cdk.Duration.minutes(5) }),
      threshold: 3,
      evaluationPeriods: 1,
    });

    new cloudwatch.Alarm(this, 'WorkflowFailureAlarm', {
      alarmName: 'TwinForge-StepFunctions-Failures',
      metric: workflow.metricFailed({ period: cdk.Duration.minutes(5) }),
      threshold: 1,
      evaluationPeriods: 1,
    });

    new cloudwatch.Alarm(this, 'ApiGateway5xxAlarm', {
      alarmName: 'TwinForge-ApiGateway-5XX',
      metric: restApi.metricServerError({ period: cdk.Duration.minutes(5) }),
      threshold: 2,
      evaluationPeriods: 1,
    });

    // 11. Phase 6: S3 Static Website Hosting Bucket (SPA fallback to index.html)
    const webHostingBucket = new s3.Bucket(this, 'TwinForgeWebBucket', {
      encryption: s3.BucketEncryption.S3_MANAGED,
      websiteIndexDocument: 'index.html',
      websiteErrorDocument: 'index.html',
      publicReadAccess: true,
      blockPublicAccess: new s3.BlockPublicAccess({
        blockPublicAcls: true,
        ignorePublicAcls: true,
        blockPublicPolicy: false,
        restrictPublicBuckets: false,
      }),
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // Stack Outputs for apps/web/.env & deployment
    new cdk.CfnOutput(this, 'ApiBaseUrl', { value: restApi.url.replace(/\/$/, '') });
    new cdk.CfnOutput(this, 'WsUrl', { value: wsStage.url });
    new cdk.CfnOutput(this, 'CognitoUserPoolId', { value: userPool.userPoolId });
    new cdk.CfnOutput(this, 'CognitoClientId', { value: userPoolClient.userPoolClientId });
    new cdk.CfnOutput(this, 'TwinMakerWorkspaceId', { value: workspace.workspaceId });
    new cdk.CfnOutput(this, 'TwinMakerAssetsBucketName', { value: twinAssetsBucket.bucketName });
    new cdk.CfnOutput(this, 'WebHostingBucketName', { value: webHostingBucket.bucketName });
    new cdk.CfnOutput(this, 'WebHostingEndpoint', { value: webHostingBucket.bucketWebsiteUrl });
    new cdk.CfnOutput(this, 'SimulatorRunnerFunctionName', { value: simulatorRunnerName });
  }
}
